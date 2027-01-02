<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Role;
use App\Models\Tag;
use App\Models\Tool;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ToolCrudTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    /**
     * @return array<string, mixed>
     */
    private function toolPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Test Tool',
            'url' => 'https://example.com',
            'description' => 'A test tool.',
            'usage' => 'Use it in your workflow.',
            'categories' => [Category::firstWhere('name', 'Code Assistance')->id],
            'roles' => [Role::firstWhere('name', 'backend')->id],
        ], $overrides);
    }

    public function test_guest_cannot_access_tools(): void
    {
        $this->withHeaders($this->statefulHeaders())->getJson('/api/tools')->assertUnauthorized();
        $this->withHeaders($this->statefulHeaders())->postJson('/api/tools', $this->toolPayload())->assertUnauthorized();
    }

    public function test_any_logged_in_user_can_add_a_tool(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $payload = $this->toolPayload([
            'examples' => 'Sample run.',
            'difficulty' => 'beginner',
            'tags' => [Tag::firstWhere('name', 'llm')->id],
            'links' => [
                ['type' => 'docs', 'url' => 'https://example.com/docs', 'label' => 'Docs'],
            ],
        ]);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $payload)
            ->assertCreated()
            ->assertJsonPath('data.name', 'Test Tool')
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.author.id', User::where('email', 'elena@frontend.local')->value('id'))
            ->assertJsonCount(1, 'data.categories')
            ->assertJsonCount(1, 'data.roles')
            ->assertJsonCount(1, 'data.tags')
            ->assertJsonCount(1, 'data.links');

        $tool = Tool::firstWhere('name', 'Test Tool');

        $this->assertNotNull($tool);
        $this->assertDatabaseHas('tools', [
            'id' => $tool->id,
            'slug' => 'test-tool',
            'status' => 'pending',
            'created_by' => User::where('email', 'elena@frontend.local')->value('id'),
        ]);
        $this->assertDatabaseHas('category_tool', ['tool_id' => $tool->id]);
        $this->assertDatabaseHas('role_tool', ['tool_id' => $tool->id]);
        $this->assertDatabaseHas('tag_tool', ['tool_id' => $tool->id]);
        $this->assertDatabaseHas('tool_links', ['tool_id' => $tool->id, 'type' => 'docs']);
    }

    public function test_owner_tool_is_approved_immediately(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload())
            ->assertCreated()
            ->assertJsonPath('data.status', 'approved');
    }

    public function test_status_and_author_cannot_be_taken_from_input(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload([
                'status' => 'approved',
                'created_by' => User::where('email', 'ivan@admin.local')->value('id'),
            ]))
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending');

        $this->assertDatabaseHas('tools', [
            'name' => 'Test Tool',
            'status' => 'pending',
            'created_by' => User::where('email', 'elena@frontend.local')->value('id'),
        ]);
    }

    public function test_tool_requires_name_url_description_usage_category_and_role(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'url', 'description', 'usage', 'categories', 'roles']);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload(['categories' => []]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('categories');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload(['roles' => []]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('roles');
    }

    public function test_tool_urls_must_be_http_or_https(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload(['url' => 'ftp://example.com']))
            ->assertStatus(422)
            ->assertJsonValidationErrors('url');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload(['docs_url' => 'ftp://example.com']))
            ->assertStatus(422)
            ->assertJsonValidationErrors('docs_url');
    }

    public function test_tool_urls_must_have_a_host_and_no_spaces_or_control_characters(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload(['url' => 'https://']))
            ->assertStatus(422)
            ->assertJsonValidationErrors('url');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload(['url' => 'https://exa mple.com']))
            ->assertStatus(422)
            ->assertJsonValidationErrors('url');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload(['url' => "https://exa\nple.com"]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('url');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload([
                'links' => [['type' => 'docs', 'url' => 'ftp://example.com']],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('links.0.url');
    }

    public function test_tool_description_and_examples_are_capped_at_2500_characters(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload(['description' => str_repeat('a', 2501)]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('description');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload(['examples' => str_repeat('a', 2501)]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('examples');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload([
                'description' => str_repeat('a', 2500),
                'examples' => str_repeat('b', 2500),
            ]))
            ->assertCreated();
    }

    public function test_author_can_view_edit_and_delete_own_pending_tool(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();
        $tool = Tool::firstWhere('name', 'Midjourney');

        $this->withHeaders($this->statefulHeaders())
            ->getJson("/api/tools/{$tool->id}")
            ->assertOk()
            ->assertJsonPath('data.name', 'Midjourney');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tools/{$tool->id}", $this->toolPayload(['name' => 'Midjourney v2']))
            ->assertOk()
            ->assertJsonPath('data.name', 'Midjourney v2');

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tools/{$tool->id}")
            ->assertNoContent();

        $this->assertSoftDeleted('tools', ['id' => $tool->id]);
    }

    public function test_author_cannot_delete_own_approved_tool(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();
        $tool = Tool::firstWhere('name', 'GitHub Copilot');

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tools/{$tool->id}")
            ->assertForbidden();

        $this->assertDatabaseHas('tools', ['id' => $tool->id, 'deleted_at' => null]);
    }

    public function test_author_can_delete_own_rejected_tool(): void
    {
        $this->loginAs('petar@backend.local')->assertOk();
        $tool = Tool::firstWhere('name', 'Perplexity');

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tools/{$tool->id}")
            ->assertNoContent();

        $this->assertSoftDeleted('tools', ['id' => $tool->id]);
    }

    public function test_owner_can_edit_and_delete_any_tool(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $tool = Tool::firstWhere('name', 'Cursor');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tools/{$tool->id}", $this->toolPayload(['name' => 'Cursor']))
            ->assertOk()
            ->assertJsonPath('data.status', 'pending');

        $copilot = Tool::firstWhere('name', 'GitHub Copilot');

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tools/{$copilot->id}")
            ->assertNoContent();

        $this->assertSoftDeleted('tools', ['id' => $copilot->id]);
    }

    public function test_non_author_non_owner_cannot_edit_or_delete_tool(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();
        $tool = Tool::firstWhere('name', 'ChatGPT');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tools/{$tool->id}", $this->toolPayload())
            ->assertForbidden();

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tools/{$tool->id}")
            ->assertForbidden();
    }

    public function test_another_users_pending_tool_returns_404_and_is_absent_from_lists(): void
    {
        $cursor = Tool::firstWhere('name', 'Cursor');
        $perplexity = Tool::firstWhere('name', 'Perplexity');

        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson("/api/tools/{$cursor->id}")
            ->assertNotFound();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools')
            ->assertOk()
            ->assertJsonMissing(['name' => 'Cursor']);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?search=Cursor')
            ->assertOk()
            ->assertJsonMissing(['name' => 'Cursor']);

        $this->withHeaders($this->statefulHeaders())
            ->getJson("/api/tools/{$perplexity->id}")
            ->assertNotFound();
    }

    public function test_author_can_view_own_pending_and_rejected_tools(): void
    {
        $cursor = Tool::firstWhere('name', 'Cursor');
        $perplexity = Tool::firstWhere('name', 'Perplexity');

        $this->loginAs('petar@backend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson("/api/tools/{$cursor->id}")
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson("/api/tools/{$perplexity->id}")
            ->assertOk();
    }

    public function test_owner_sees_all_statuses(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools')
            ->assertOk()
            ->assertJsonFragment(['name' => 'Cursor'])
            ->assertJsonFragment(['name' => 'Perplexity']);
    }

    public function test_editing_approved_tool_by_non_owner_resets_it_to_pending(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();
        $copilot = Tool::firstWhere('name', 'GitHub Copilot');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tools/{$copilot->id}", $this->toolPayload(['name' => 'GitHub Copilot']))
            ->assertOk()
            ->assertJsonPath('data.status', 'pending');

        $this->assertDatabaseHas('tools', ['id' => $copilot->id, 'status' => 'pending']);
    }

    public function test_owner_editing_approved_tool_keeps_it_approved(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $chatgpt = Tool::firstWhere('name', 'ChatGPT');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tools/{$chatgpt->id}", $this->toolPayload(['name' => 'ChatGPT']))
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');
    }

    public function test_filters_return_expected_tools(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?search=ChatGPT')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'ChatGPT');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?role=backend')
            ->assertOk()
            ->assertJsonCount(4, 'data')
            ->assertJsonFragment(['name' => 'GitHub Copilot'])
            ->assertJsonFragment(['name' => 'Zapier'])
            ->assertJsonMissing(['name' => 'Cursor']);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?category='.Category::firstWhere('name', 'Code Assistance')->id)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['name' => 'Claude']);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?tags[]='.Tag::firstWhere('name', 'llm')->id)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['name' => 'Claude'])
            ->assertJsonFragment(['name' => 'ChatGPT']);
    }

    public function test_search_matches_author_name(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?search='.urlencode('Иван'))
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['name' => 'Claude'])
            ->assertJsonFragment(['name' => 'Zapier'])
            ->assertJsonMissing(['name' => 'ChatGPT']);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?search='.urlencode('Георгиев'))
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['name' => 'ChatGPT'])
            ->assertJsonFragment(['name' => 'Stable Diffusion']);
    }

    public function test_author_search_does_not_leak_another_users_pending_tools(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?search='.urlencode('Петър'))
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonMissing(['name' => 'Cursor'])
            ->assertJsonMissing(['name' => 'LangSmith'])
            ->assertJsonMissing(['name' => 'Perplexity']);

        $this->loginAs('petar@backend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?search='.urlencode('Петър'))
            ->assertOk()
            ->assertJsonFragment(['name' => 'Cursor'])
            ->assertJsonFragment(['name' => 'LangSmith'])
            ->assertJsonFragment(['name' => 'Perplexity']);
    }

    public function test_tools_can_be_sorted_by_time_added(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $ownerId = User::where('email', 'ivan@admin.local')->value('id');

        $oldest = Tool::factory()->create(['created_by' => $ownerId, 'created_at' => now()->subYears(10)]);
        $middle = Tool::factory()->create(['created_by' => $ownerId, 'created_at' => now()->addYears(5)]);
        $newest = Tool::factory()->create(['created_by' => $ownerId, 'created_at' => now()->addYears(10)]);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?sort=newest')
            ->assertOk()
            ->assertJsonPath('data.0.id', $newest->id)
            ->assertJsonPath('data.1.id', $middle->id);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?sort=oldest')
            ->assertOk()
            ->assertJsonPath('data.0.id', $oldest->id);
    }

    public function test_invalid_sort_is_rejected(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?sort=invalid')
            ->assertStatus(422)
            ->assertJsonValidationErrors('sort');
    }

    public function test_pagination_returns_pages(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        Tool::factory()->count(6)->create(['created_by' => User::where('email', 'elena@frontend.local')->value('id')]);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools')
            ->assertOk()
            ->assertJsonPath('meta.total', 13)
            ->assertJsonCount(12, 'data');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools?page=2')
            ->assertOk()
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonCount(1, 'data');
    }

    public function test_update_replaces_links(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload([
                'links' => [
                    ['type' => 'docs', 'url' => 'https://example.com/docs', 'label' => 'Docs'],
                    ['type' => 'video', 'url' => 'https://example.com/video', 'label' => 'Video'],
                ],
            ]))
            ->assertCreated()
            ->assertJsonCount(2, 'data.links');

        $tool = Tool::firstWhere('name', 'Test Tool');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tools/{$tool->id}", $this->toolPayload([
                'name' => 'Test Tool',
                'links' => [
                    ['type' => 'other', 'url' => 'https://example.com/other', 'label' => null],
                ],
            ]))
            ->assertOk()
            ->assertJsonCount(1, 'data.links')
            ->assertJsonPath('data.links.0.type', 'other');

        $this->assertDatabaseHas('tool_links', ['tool_id' => $tool->id, 'type' => 'other']);
        $this->assertDatabaseMissing('tool_links', ['tool_id' => $tool->id, 'type' => 'docs']);
    }

    public function test_tool_create_update_and_delete_are_audited(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', $this->toolPayload())
            ->assertCreated();

        $tool = Tool::firstWhere('name', 'Test Tool');
        $elenaId = User::where('email', 'elena@frontend.local')->value('id');

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'tool_created',
            'user_id' => $elenaId,
            'subject_type' => Tool::class,
            'subject_id' => $tool->id,
        ]);

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/tools/{$tool->id}", $this->toolPayload(['name' => 'Renamed Tool']))
            ->assertOk();

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'tool_updated',
            'user_id' => $elenaId,
            'subject_type' => Tool::class,
            'subject_id' => $tool->id,
        ]);

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tools/{$tool->id}")
            ->assertNoContent();

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'tool_deleted',
            'user_id' => $elenaId,
            'subject_type' => Tool::class,
            'subject_id' => $tool->id,
        ]);
    }
}