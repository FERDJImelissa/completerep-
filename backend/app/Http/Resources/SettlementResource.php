<?php

namespace App\Http\Resources;

use App\Models\Settlement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SettlementResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $user = $request->user();

        return [
            'id' => $this->id,
            'group_id' => $this->group_id,
            'from_user_id' => $this->from_user_id,
            'to_user_id' => $this->to_user_id,
            'from_user' => $this->whenLoaded('fromUser', fn () => $this->fromUser ? [
                'id' => $this->fromUser->id,
                'name' => $this->fromUser->name,
                'first_name' => $this->fromUser->first_name,
                'last_name' => $this->fromUser->last_name,
            ] : null),
            'to_user' => $this->whenLoaded('toUser', fn () => $this->toUser ? [
                'id' => $this->toUser->id,
                'name' => $this->toUser->name,
                'first_name' => $this->toUser->first_name,
                'last_name' => $this->toUser->last_name,
            ] : null),
            'amount' => (string) $this->amount,
            'currency' => $this->currency,
            'exchange_rate' => (string) $this->exchange_rate,
            'amount_dzd' => (string) $this->amount_dzd,
            'payment_method' => $this->payment_method,
            'status' => $this->status,
            'note' => $this->note ?? '',
            'can_respond' => $user !== null
                && $this->to_user_id === $user->id
                && $this->status === Settlement::STATUS_PENDING,
            'responded_at' => $this->responded_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
