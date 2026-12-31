<?php

namespace Database\Factories;

use App\Models\Tool;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Tool>
 */
class ToolFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->unique()->word();

        return [
            'name' => $name,
            'slug' => Str::slug($name).'-'.fake()->unique()->numberBetween(1, 999999),
            'url' => 'https://'.fake()->unique()->domainName(),
            'description' => fake()->sentence(),
            'usage' => fake()->sentence(),
            'examples' => fake()->sentence(),
            'difficulty' => fake()->randomElement(['beginner', 'intermediate', 'advanced']),
            'status' => 'pending',
            'created_by' => User::factory(),
        ];
    }
}