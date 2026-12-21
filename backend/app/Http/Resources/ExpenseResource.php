<?php

namespace App\Http\Resources;

use App\Models\ExpensePayer;
use App\Models\ExpenseShare;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Gate;

class ExpenseResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $canManage = $user ? Gate::forUser($user)->allows('update', $this->resource) : false;

        return [
            'id' => $this->id,
            'group_id' => $this->group_id,
            'title' => $this->title,
            'description' => $this->description ?? '',
            'category' => $this->category,
            'amount' => (string) $this->amount,
            'currency' => $this->currency,
            'exchange_rate' => (string) $this->exchange_rate,
            'amount_dzd' => (string) $this->amount_dzd,
            'split_type' => $this->split_type,
            'expense_date' => $this->expense_date?->format('Y-m-d'),
            'has_receipt' => $this->receipt_path !== null,
            'receipt_url' => $this->receipt_path !== null
                ? "/api/groups/{$this->group_id}/expenses/{$this->id}/receipt"
                : null,
            'created_by' => $this->created_by,
            'creator' => $this->whenLoaded('creator', fn () => $this->creator ? [
                'id' => $this->creator->id,
                'name' => $this->creator->name,
                'first_name' => $this->creator->first_name,
                'last_name' => $this->creator->last_name,
            ] : null),
            'payers' => $this->whenLoaded('payers', fn () => $this->payers->map(fn (ExpensePayer $payer): array => [
                'user_id' => $payer->user_id,
                'name' => $payer->user?->name,
                'amount_paid' => (string) $payer->amount_paid,
                'amount_paid_dzd' => (string) $payer->amount_paid_dzd,
            ])),
            'shares' => $this->whenLoaded('shares', fn () => $this->shares->map(fn (ExpenseShare $share): array => [
                'user_id' => $share->user_id,
                'name' => $share->user?->name,
                'share_amount' => (string) $share->share_amount,
                'share_amount_dzd' => (string) $share->share_amount_dzd,
            ])),
            'can_edit' => $canManage,
            'can_delete' => $canManage,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
