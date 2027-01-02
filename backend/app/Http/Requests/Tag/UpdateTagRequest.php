<?php

namespace App\Http\Requests\Tag;

class UpdateTagRequest extends StoreTagRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'name' => $this->uniqueNameRule($this->route('tag')),
        ];
    }
}