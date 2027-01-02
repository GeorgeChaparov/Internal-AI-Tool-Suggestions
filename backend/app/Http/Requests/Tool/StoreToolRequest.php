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
            'description' => ['required', 'string', 'max:2500'],
            'usage' => ['required', 'string'],
            'examples' => ['nullable', 'string', 'max:2500'],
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
            if (! is_string($value)) {
                return;
            }

            if (preg_match('/[\x00-\x20\x7F]/', $value)) {
                $fail('The :attribute must not contain spaces or control characters.');

                return;
            }

            if (! preg_match('#^https?://#i', $value)) {
                $fail('The :attribute must be an http or https URL.');

                return;
            }

            if (filter_var($value, FILTER_VALIDATE_URL) === false) {
                $fail('The :attribute is not a valid URL.');

                return;
            }

            $host = parse_url($value, PHP_URL_HOST);

            if (! is_string($host) || $host === '') {
                $fail('The :attribute must include a valid domain or IP host.');
            }
        };
    }
}