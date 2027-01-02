<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Role;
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

    public function test_guest_cannot_access_roles_categories_and_tags(): void
    {
        $this->withHeaders($this->statefulHeaders())->getJson('/api/roles')->assertUnauthorized();
        $this->withHeaders($this->statefulHeaders())->getJson('/api/categories')->assertUnauthorized();
        $this->withHeaders($this->statefulHeaders())->getJson('/api/tags')->assertUnauthorized();
    }

    public function test_logged_in_user_sees_the_seven_roles(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/roles')
            ->assertOk()
            ->assertJsonCount(7, 'data')
            ->assertJsonFragment(['name' => 'owner'])
            ->assertJsonFragment(['name' => 'data_scientist']);
    }

    public function test_list_create_list_again_shows_the_new_role(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/roles')
            ->assertOk()
            ->assertJsonCount(7, 'data');

        $this->assertTrue(Cache::has('roles'));

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/roles', ['name' => 'security'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'security');

        $this->assertFalse(Cache::has('roles'));

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/roles')
            ->assertOk()
            ->assertJsonCount(8, 'data')
            ->assertJsonFragment(['name' => 'security']);
    }

    public function test_role_deletion_invalidates_the_cached_list(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $role = Role::factory()->create();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/roles')
            ->assertOk()
            ->assertJsonCount(8, 'data');

        $this->assertTrue(Cache::has('roles'));

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/roles/{$role->id}")
            ->assertNoContent();

        $this->assertFalse(Cache::has('roles'));

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/roles')
            ->assertOk()
            ->assertJsonCount(7, 'data')
            ->assertJsonMissing(['name' => $role->name]);
    }

    public function test_list_create_list_again_shows_the_new_category(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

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
        $this->loginAs('petar@backend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/categories', ['name' => 'code assistance'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }

    public function test_category_name_stays_unique_on_update(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $category = Category::firstWhere('name', 'Writing & Content');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/categories/{$category->id}", ['name' => 'code assistance'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }

    public function test_non_owner_cannot_update_or_delete_category(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();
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
        $this->loginAs('ivan@admin.local')->assertOk();
        $category = Category::firstWhere('name', 'Code Assistance');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/categories/{$category->id}", ['name' => 'Code Help'])
            ->assertOk()
            ->assertJsonPath('data.name', 'Code Help');
    }

    public function test_owner_cannot_delete_category_with_tools(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $category = Category::firstWhere('name', 'Code Assistance');
        $category->tools()->attach(Tool::factory()->create());

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/categories/{$category->id}")
            ->assertStatus(422);

        $this->assertDatabaseHas('categories', ['id' => $category->id]);
    }

    public function test_owner_can_delete_category_without_tools(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $category = Category::factory()->create();

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/categories/{$category->id}")
            ->assertNoContent();

        $this->assertDatabaseMissing('categories', ['id' => $category->id]);
    }

    public function test_list_create_list_again_shows_the_new_tag(): void
    {
        $this->loginAs('petar@backend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tags')
            ->assertOk()
            ->assertJsonCount(8, 'data');

        $this->assertTrue(Cache::has('tags'));

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tags', ['name' => 'local-first'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'local-first');

        $this->assertFalse(Cache::has('tags'));

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tags')
            ->assertOk()
            ->assertJsonCount(9, 'data')
            ->assertJsonFragment(['name' => 'local-first']);
    }

    public function test_tag_rename_invalidates_the_cached_list(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $tag = Tag::firstWhere('name', 'llm');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tags')
            ->assertOk()
            ->assertJsonFragment(['name' => 'llm']);

        $this->assertTrue(Cache::has('tags'));

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tags/{$tag->id}", ['name' => 'language-model'])
            ->assertOk()
            ->assertJsonPath('data.name', 'language-model');

        $this->assertFalse(Cache::has('tags'));

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tags')
            ->assertOk()
            ->assertJsonCount(8, 'data')
            ->assertJsonMissing(['name' => 'llm'])
            ->assertJsonFragment(['name' => 'language-model']);
    }

    public function test_tag_deletion_invalidates_the_cached_list(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $tag = Tag::firstWhere('name', 'search');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tags')
            ->assertOk()
            ->assertJsonCount(8, 'data');

        $this->assertTrue(Cache::has('tags'));

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tags/{$tag->id}")
            ->assertNoContent();

        $this->assertFalse(Cache::has('tags'));

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tags')
            ->assertOk()
            ->assertJsonCount(7, 'data')
            ->assertJsonMissing(['name' => 'search']);
    }

    public function test_tag_name_is_case_insensitively_unique(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tags', ['name' => 'LLM'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }

    public function test_non_owner_cannot_update_or_delete_tag(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();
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
        $this->loginAs('ivan@admin.local')->assertOk();
        $tag = Tag::firstWhere('name', 'llm');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tags/{$tag->id}", ['name' => 'language-model'])
            ->assertOk()
            ->assertJsonPath('data.name', 'language-model');
    }

    public function test_owner_can_delete_tag(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $tag = Tag::firstWhere('name', 'search');

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tags/{$tag->id}")
            ->assertNoContent();

        $this->assertDatabaseMissing('tags', ['id' => $tag->id]);
    }

    public function test_cached_models_are_in_the_serializable_classes_allowlist(): void
    {
        $serializable = config('cache.serializable_classes');

        $this->assertContains(Category::class, $serializable);
        $this->assertContains(Role::class, $serializable);
        $this->assertContains(Tag::class, $serializable);
    }
}