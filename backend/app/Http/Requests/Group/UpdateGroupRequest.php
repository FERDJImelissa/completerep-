<?php

namespace App\Http\Requests\Group;

use App\Models\Group;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateGroupRequest extends FormRequest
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
            'name' => ['sometimes', 'required', 'string', 'min:3', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'category' => ['sometimes', 'string', Rule::in(Group::CATEGORIES)],
            'currency' => ['sometimes', 'required', 'string', Rule::in(Group::CURRENCIES)],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Le nom du groupe est obligatoire.',
            'name.min' => 'Le nom du groupe doit contenir au moins 3 caractères.',
            'category.in' => 'La catégorie sélectionnée est invalide.',
            'currency.in' => 'La devise doit être DZD, EUR ou USD.',
            'end_date.after_or_equal' => 'La date de fin ne peut pas être antérieure à la date de début.',
        ];
    }
}
