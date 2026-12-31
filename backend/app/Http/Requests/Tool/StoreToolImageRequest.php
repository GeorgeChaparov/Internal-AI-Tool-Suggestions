<?php

namespace App\Http\Requests\Tool;

use App\Models\Tool;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreToolImageRequest extends FormRequest
{
    private const MAX_IMAGES = 5;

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
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }

    /**
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $tool = $this->route('tool');

                if ($tool instanceof Tool && $tool->images()->count() >= self::MAX_IMAGES) {
                    $validator->errors()->add('image', 'A tool may have at most '.self::MAX_IMAGES.' images.');
                }
            },
        ];
    }
}