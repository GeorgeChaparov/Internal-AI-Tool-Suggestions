<?php

namespace App\Http\Requests\TwoFactor;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SetupTwoFactorRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['method' => $this->route('method')]);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'method' => ['required', Rule::in(['email', 'totp'])],
            'password' => [
                Rule::requiredIf(fn () => (bool) $this->user()?->two_factor_method),
                'current_password',
            ],
        ];
    }
}