<?php

namespace App\Http\Requests\Category;

class UpdateCategoryRequest extends StoreCategoryRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'name' => $this->uniqueNameRule($this->route('category')),
        ];
    }
}