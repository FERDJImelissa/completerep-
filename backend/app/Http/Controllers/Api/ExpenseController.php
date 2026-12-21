<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Expense\StoreExpenseRequest;
use App\Http\Requests\Expense\UpdateExpenseRequest;
use App\Http\Resources\ExpenseResource;
use App\Models\Expense;
use App\Models\Group;
use App\Services\ExpenseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExpenseController extends Controller
{
    public function __construct(
        private readonly ExpenseService $expenseService
    ) {}

    public function index(Request $request, Group $group): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', [Expense::class, $group]);

        $query = $group->expenses()
            ->with(['creator', 'payers.user', 'shares.user'])
            ->orderByDesc('expense_date')
            ->orderByDesc('id');

        if ($request->filled('category')) {
            $query->where('category', (string) $request->query('category'));
        }

        if ($request->filled('currency')) {
            $query->where('currency', (string) $request->query('currency'));
        }

        if ($request->filled('payer_id')) {
            $payerId = (int) $request->query('payer_id');
            $query->whereHas('payers', fn ($q) => $q->where('user_id', $payerId));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('expense_date', '>=', (string) $request->query('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('expense_date', '<=', (string) $request->query('date_to'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->query('search'));
            $query->where(function ($q) use ($search): void {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $perPage = min(max((int) $request->query('per_page', 15), 1), 50);

        return ExpenseResource::collection($query->paginate($perPage));
    }

    public function store(StoreExpenseRequest $request, Group $group): JsonResponse
    {
        Gate::authorize('create', [Expense::class, $group]);

        $expense = $this->expenseService->create(
            $group,
            $request->user(),
            $request->validated(),
            $request->file('receipt')
        );

        return (new ExpenseResource($expense))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Group $group, Expense $expense): ExpenseResource
    {
        Gate::authorize('view', $expense);

        $expense->load(['creator', 'payers.user', 'shares.user']);

        return new ExpenseResource($expense);
    }

    public function update(UpdateExpenseRequest $request, Group $group, Expense $expense): ExpenseResource
    {
        Gate::authorize('update', $expense);

        $updated = $this->expenseService->update(
            $expense,
            $request->user(),
            $request->validated(),
            $request->file('receipt'),
            $request->boolean('remove_receipt')
        );

        return new ExpenseResource($updated);
    }

    public function destroy(Request $request, Group $group, Expense $expense): Response
    {
        Gate::authorize('delete', $expense);

        $this->expenseService->delete($expense, $request->user());

        return response()->noContent();
    }

    public function receipt(Group $group, Expense $expense): StreamedResponse
    {
        Gate::authorize('view', $expense);

        if (! $expense->receipt_path || ! Storage::disk('local')->exists($expense->receipt_path)) {
            abort(404, 'Aucun justificatif disponible pour cette dépense.');
        }

        return Storage::disk('local')->response($expense->receipt_path);
    }
}
