<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settlement\StoreSettlementRequest;
use App\Http\Resources\SettlementResource;
use App\Models\Group;
use App\Models\Settlement;
use App\Services\SettlementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class SettlementController extends Controller
{
    public function __construct(
        private readonly SettlementService $settlementService
    ) {}

    public function index(Request $request, Group $group): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', [Settlement::class, $group]);

        $query = $group->settlements()
            ->with(['fromUser', 'toUser'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($request->filled('status') && in_array($request->query('status'), Settlement::STATUSES, true)) {
            $query->where('status', (string) $request->query('status'));
        }

        $perPage = min(max((int) $request->query('per_page', 20), 1), 50);

        return SettlementResource::collection($query->paginate($perPage));
    }

    public function store(StoreSettlementRequest $request, Group $group): JsonResponse
    {
        Gate::authorize('create', [Settlement::class, $group]);

        $settlement = $this->settlementService->declare(
            $group,
            $request->user(),
            $request->validated()
        );

        return (new SettlementResource($settlement))
            ->response()
            ->setStatusCode(201);
    }

    public function confirm(Request $request, Group $group, Settlement $settlement): SettlementResource
    {
        Gate::authorize('respond', $settlement);

        $updated = $this->settlementService->confirm($settlement, $request->user());

        return new SettlementResource($updated);
    }

    public function refuse(Request $request, Group $group, Settlement $settlement): SettlementResource
    {
        Gate::authorize('respond', $settlement);

        $updated = $this->settlementService->refuse($settlement, $request->user());

        return new SettlementResource($updated);
    }
}
