<?php

namespace App\Http\Requests\Expense;

use App\Models\Expense;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateExpenseRequest extends FormRequest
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
            'title' => ['required', 'string', 'min:2', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'category' => ['required', 'string', Rule::in(Expense::CATEGORIES)],
            'amount' => ['required', 'numeric', 'gt:0'],
            'currency' => ['required', 'string', Rule::in(Expense::CURRENCIES)],
            'exchange_rate' => ['nullable', 'numeric', 'gt:0'],
            'split_type' => ['required', 'string', Rule::in(Expense::SPLIT_TYPES)],
            'expense_date' => ['required', 'date'],
            'payers' => ['required', 'array', 'min:1'],
            'payers.*.user_id' => ['required', 'integer', 'exists:users,id'],
            'payers.*.amount_paid' => ['required', 'numeric', 'gt:0'],
            'participant_ids' => ['required_if:split_type,equal', 'array'],
            'participant_ids.*' => ['integer', 'exists:users,id'],
            'shares' => ['required_if:split_type,custom', 'array'],
            'shares.*.user_id' => ['required_with:shares', 'integer', 'exists:users,id'],
            'shares.*.share_amount' => ['required_with:shares', 'numeric', 'gt:0'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'remove_receipt' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'title.required' => 'Le nom de la dépense est obligatoire.',
            'amount.required' => 'Le montant est obligatoire.',
            'amount.gt' => 'Le montant doit être supérieur à zéro.',
            'currency.in' => 'La devise doit être DZD, EUR ou USD.',
            'category.in' => 'La catégorie sélectionnée est invalide.',
            'split_type.in' => 'Le mode de répartition est invalide.',
            'expense_date.required' => 'La date de la dépense est obligatoire.',
            'payers.required' => 'Au moins un payeur est requis.',
            'receipt.mimes' => 'Le justificatif doit être une image (JPG, PNG, WEBP) ou un fichier PDF.',
            'receipt.max' => 'Le justificatif ne doit pas dépasser 5 Mo.',
        ];
    }
}
