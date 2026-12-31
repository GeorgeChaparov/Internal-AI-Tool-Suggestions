<?php

namespace Database\Factories;

use App\Models\Tool;
use App\Models\ToolLink;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ToolLink>
 */
class ToolLinkFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'tool_id' => Tool::factory(),
            'type' => fake()->randomElement(['example', 'video', 'docs', 'other']),
            'url' => fake()->url(),
            'label' => fake()->word(),
        ];
    }
}