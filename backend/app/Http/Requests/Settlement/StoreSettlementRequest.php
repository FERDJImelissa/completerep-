<?php

namespace App\Http\Requests\Settlement;

use App\Models\Settlement;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSettlementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'to_user_id' => ['required', 'integer', 'exists:users,id'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'currency' => ['required', 'string', Rule::in(Settlement::CURRENCIES)],
            'exchange_rate' => ['nullable', 'numeric', 'gt:0'],
            'payment_method' => ['nullable', 'string', Rule::in(Settlement::PAYMENT_METHODS)],
            'note' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'to_user_id.required' => 'Le bénéficiaire est obligatoire.',
            'to_user_id.exists' => 'Le bénéficiaire sélectionné est introuvable.',
            'amount.required' => 'Le montant du remboursement est obligatoire.',
            'amount.gt' => 'Le montant doit être supérieur à zéro.',
            'currency.in' => 'La devise doit être DZD, EUR ou USD.',
            'payment_method.in' => 'Le mode de paiement est invalide.',
        ];
    }
}
