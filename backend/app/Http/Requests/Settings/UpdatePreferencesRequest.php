<?php

namespace App\Http\Requests\Settings;

use App\Models\Group;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePreferencesRequest extends FormRequest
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
            'locale' => ['required', 'string', Rule::in(['fr'])],
            'default_currency' => ['required', 'string', Rule::in(Group::CURRENCIES)],
            'email_notifications_enabled' => ['required', 'boolean'],
            'in_app_notifications_enabled' => ['required', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'locale.in' => 'La langue sélectionnée n\'est pas encore prise en charge.',
            'default_currency.in' => 'La devise par défaut doit être DZD, EUR ou USD.',
        ];
    }
}
