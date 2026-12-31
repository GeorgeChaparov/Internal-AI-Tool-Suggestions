<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Tag;
use App\Models\Tool;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class CategoryTagTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    /**
     * @return array<string, string>
     */
    private function statefulHeaders(): array
    {
        return [
            'Accept' => 'application/json',
            'Referer' => 'http://localhost',
        ];
    }

    private function loginAs(string $email): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => $email,
                'password' => 'password',
            ])
            ->assertOk();
    }

    public function test_guest_cannot_access_roles_categories_and_tags(): void
    {
        $this->withHeaders($this->statefulHeaders())->getJson('/api/roles')->assertUnauthorized();
        $this->withHeaders($this->statefulHeaders())->getJson('/api/categories')->assertUnauthorized();
        $this->withHeaders($this->statefulHeaders())->getJson('/api/tags')->assertUnauthorized();
    }

    public function test_logged_in_user_sees_the_seven_roles(): void
    {
        $this->loginAs('elena@frontend.local');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/roles')
            ->assertOk()
            ->assertJsonCount(7, 'data')
            ->assertJsonFragment(['name' => 'owner'])
            ->assertJsonFragment(['name' => 'data_scientist']);
    }

    public function test_list_create_list_again_shows_the_new_category(): void
    {
        $this->loginAs('elena@frontend.local');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/categories')
            ->assertOk()
            ->assertJsonCount(5, 'data');

        $this->assertTrue(Cache::has('categories'));

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/categories', ['name' => 'Testing Tools'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Testing Tools');

        $this->assertFalse(Cache::has('categories'));

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/categories')
            ->assertOk()
            ->assertJsonCount(6, 'data')
            ->assertJsonFragment(['name' => 'Testing Tools']);
    }

    public function test_category_name_is_case_insensitively_unique(): void
    {
        $this->loginAs('petar@backend.local');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/categories', ['name' => 'code assistance'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }

    public function test_category_name_stays_unique_on_update(): void
    {
        $this->loginAs('ivan@admin.local');
        $category = Category::firstWhere('name', 'Writing & Content');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/categories/{$category->id}", ['name' => 'code assistance'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }

    public function test_non_owner_cannot_update_or_delete_category(): void
    {
        $this->loginAs('elena@frontend.local');
        $category = Category::firstWhere('name', 'Code Assistance');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/categories/{$category->id}", ['name' => 'Renamed'])
            ->assertForbidden();

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/categories/{$category->id}")
            ->assertForbidden();
    }

    public function test_owner_can_rename_category(): void
    {
        $this->loginAs('ivan@admin.local');
        $category = Category::firstWhere('name', 'Code Assistance');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/categories/{$category->id}", ['name' => 'Code Help'])
            ->assertOk()
            ->assertJsonPath('data.name', 'Code Help');
    }

    public function test_owner_cannot_delete_category_with_tools(): void
    {
        $this->loginAs('ivan@admin.local');
        $category = Category::firstWhere('name', 'Code Assistance');
        $category->tools()->attach(Tool::factory()->create());

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/categories/{$category->id}")
            ->assertStatus(422);

        $this->assertDatabaseHas('categories', ['id' => $category->id]);
    }

    public function test_owner_can_delete_category_without_tools(): void
    {
        $this->loginAs('ivan@admin.local');
        $category = Category::factory()->create();

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/categories/{$category->id}")
            ->assertNoContent();

        $this->assertDatabaseMissing('categories', ['id' => $category->id]);
    }

    public function test_list_create_list_again_shows_the_new_tag(): void
    {
        $this->loginAs('petar@backend.local');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tags')
            ->assertOk()
            ->assertJsonCount(8, 'data');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tags', ['name' => 'local-first'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'local-first');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tags')
            ->assertOk()
            ->assertJsonCount(9, 'data')
            ->assertJsonFragment(['name' => 'local-first']);
    }

    public function test_tag_name_is_case_insensitively_unique(): void
    {
        $this->loginAs('elena@frontend.local');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tags', ['name' => 'LLM'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }

    public function test_non_owner_cannot_update_or_delete_tag(): void
    {
        $this->loginAs('elena@frontend.local');
        $tag = Tag::firstWhere('name', 'llm');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tags/{$tag->id}", ['name' => 'renamed'])
            ->assertForbidden();

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tags/{$tag->id}")
            ->assertForbidden();
    }

    public function test_owner_can_rename_tag(): void
    {
        $this->loginAs('ivan@admin.local');
        $tag = Tag::firstWhere('name', 'llm');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tags/{$tag->id}", ['name' => 'language-model'])
            ->assertOk()
            ->assertJsonPath('data.name', 'language-model');
    }

    public function test_owner_can_delete_tag(): void
    {
        $this->loginAs('ivan@admin.local');
        $tag = Tag::firstWhere('name', 'search');

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tags/{$tag->id}")
            ->assertNoContent();

        $this->assertDatabaseMissing('tags', ['id' => $tag->id]);
    }
}