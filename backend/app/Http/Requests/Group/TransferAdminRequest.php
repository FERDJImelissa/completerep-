<?php

namespace App\Http\Requests\Group;

use Illuminate\Foundation\Http\FormRequest;

class TransferAdminRequest extends FormRequest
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
            'new_admin_id' => ['required', 'integer', 'exists:users,id'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'new_admin_id.required' => 'Le nouveau membre administrateur est requis.',
            'new_admin_id.exists' => 'L\'utilisateur sélectionné est introuvable.',
        ];
    }
}
