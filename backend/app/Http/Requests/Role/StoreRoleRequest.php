<?php

namespace App\Http\Requests\Role;

use App\Models\Role;
use Illuminate\Foundation\Http\FormRequest;

class StoreRoleRequest extends FormRequest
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
            'name' => [
                'required',
                'string',
                'max:255',
                function ($attribute, $value, $fail): void {
                    if (! is_string($value)) {
                        return;
                    }

                    if (Role::whereRaw('LOWER(name) = ?', [mb_strtolower($value)])->exists()) {
                        $fail('The name has already been taken.');
                    }
                },
            ],
        ];
    }
}