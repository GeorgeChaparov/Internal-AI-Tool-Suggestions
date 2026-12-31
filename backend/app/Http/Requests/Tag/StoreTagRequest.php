<?php

namespace App\Http\Requests\Tag;

use App\Models\Tag;
use Illuminate\Foundation\Http\FormRequest;

class StoreTagRequest extends FormRequest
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

                    if (Tag::whereRaw('LOWER(name) = ?', [mb_strtolower($value)])->exists()) {
                        $fail('The name has already been taken.');
                    }
                },
            ],
        ];
    }
}