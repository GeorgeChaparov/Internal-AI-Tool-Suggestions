<?php

namespace App\Http\Requests\Category;

use App\Models\Category;
use Illuminate\Foundation\Http\FormRequest;

class StoreCategoryRequest extends FormRequest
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
            'name' => $this->uniqueNameRule(),
        ];
    }

    /**
     * @return array<int, mixed>
     */
    protected function uniqueNameRule(mixed $exceptId = null): array
    {
        return [
            'required',
            'string',
            'max:255',
            function ($attribute, $value, $fail) use ($exceptId): void {
                if (! is_string($value)) {
                    return;
                }

                $query = Category::whereRaw('LOWER(name) = ?', [mb_strtolower($value)]);

                if ($exceptId !== null) {
                    $query->whereKeyNot($exceptId);
                }

                if ($query->exists()) {
                    $fail('The name has already been taken.');
                }
            },
        ];
    }
}