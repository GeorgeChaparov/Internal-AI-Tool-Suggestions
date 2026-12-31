<?php

namespace App\Http\Requests\Tool;

use Illuminate\Foundation\Http\FormRequest;

class StoreToolRequest extends FormRequest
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
            'name' => ['required', 'string', 'max:255'],
            'url' => ['required', 'string', 'max:2048', 'url', $this->httpOrHttpsRule()],
            'docs_url' => ['nullable', 'string', 'max:2048', 'url', $this->httpOrHttpsRule()],
            'docs_markdown' => ['nullable', 'string'],
            'description' => ['required', 'string'],
            'usage' => ['required', 'string'],
            'examples' => ['nullable', 'string'],
            'difficulty' => ['nullable', 'in:beginner,intermediate,advanced'],
            'categories' => ['required', 'array', 'min:1'],
            'categories.*' => ['integer', 'exists:categories,id'],
            'roles' => ['required', 'array', 'min:1'],
            'roles.*' => ['integer', 'exists:roles,id'],
            'tags' => ['nullable', 'array'],
            'tags.*' => ['integer', 'exists:tags,id'],
            'links' => ['nullable', 'array'],
            'links.*.type' => ['required', 'in:example,video,docs,other'],
            'links.*.url' => ['required', 'string', 'max:2048', 'url', $this->httpOrHttpsRule()],
            'links.*.label' => ['nullable', 'string', 'max:255'],
        ];
    }

    protected function httpOrHttpsRule(): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail): void {
            if (is_string($value) && ! preg_match('#^https?://#i', $value)) {
                $fail('The :attribute must be an http or https URL.');
            }
        };
    }
}