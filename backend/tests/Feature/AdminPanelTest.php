<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Tool;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    /**
     * @return array<string, int>
     */
    private function dashboardCounts(): array
    {
        $data = $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/dashboard')
            ->assertOk()
            ->json('data');

        $this->assertIsArray($data);

        return $data;
    }

    public function test_guest_cannot_access_admin_endpoints(): void
    {
        $tool = Tool::firstWhere('name', 'Midjourney');

        $this->withHeaders($this->statefulHeaders())->getJson('/api/admin/tools')->assertUnauthorized();
        $this->withHeaders($this->statefulHeaders())->postJson("/api/admin/tools/{$tool->id}/approve")->assertUnauthorized();
        $this->withHeaders($this->statefulHeaders())->postJson("/api/admin/tools/{$tool->id}/reject", ['reason' => 'No'])->assertUnauthorized();
        $this->withHeaders($this->statefulHeaders())->getJson('/api/admin/audit-logs')->assertUnauthorized();
    }

    public function test_non_owner_gets_403_on_admin_endpoints(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();
        $tool = Tool::firstWhere('name', 'Midjourney');

        $this->withHeaders($this->statefulHeaders())->getJson('/api/admin/tools')->assertForbidden();
        $this->withHeaders($this->statefulHeaders())->postJson("/api/admin/tools/{$tool->id}/approve")->assertForbidden();
        $this->withHeaders($this->statefulHeaders())->postJson("/api/admin/tools/{$tool->id}/reject", ['reason' => 'No'])->assertForbidden();
        $this->withHeaders($this->statefulHeaders())->getJson('/api/admin/audit-logs')->assertForbidden();
    }

    public function test_owner_lists_admin_tools_with_filters(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/tools?status=pending')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonFragment(['name' => 'Midjourney'])
            ->assertJsonFragment(['name' => 'Cursor'])
            ->assertJsonFragment(['name' => 'LangSmith'])
            ->assertJsonMissing(['name' => 'ChatGPT']);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/tools?status=approved&role=backend')
            ->assertOk()
            ->assertJsonFragment(['name' => 'GitHub Copilot'])
            ->assertJsonMissing(['name' => 'Midjourney']);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/tools?category='.Category::firstWhere('name', 'Image & Video')->id)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['name' => 'Midjourney'])
            ->assertJsonFragment(['name' => 'Stable Diffusion']);
    }

    public function test_owner_searches_admin_tools_by_author_name(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/tools?search='.urlencode('Елена'))
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonFragment(['name' => 'GitHub Copilot'])
            ->assertJsonFragment(['name' => 'Midjourney'])
            ->assertJsonFragment(['name' => 'Notion AI'])
            ->assertJsonMissing(['name' => 'ChatGPT']);
    }

    public function test_owner_sorts_admin_tools_by_time_added(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $ownerId = User::where('email', 'ivan@admin.local')->value('id');

        $oldest = Tool::factory()->create(['created_by' => $ownerId, 'created_at' => now()->subYears(10)]);
        $newest = Tool::factory()->create(['created_by' => $ownerId, 'created_at' => now()->addYears(10)]);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/tools')
            ->assertOk()
            ->assertJsonPath('data.0.id', $newest->id);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/tools?sort=oldest')
            ->assertOk()
            ->assertJsonPath('data.0.id', $oldest->id);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/tools?sort=nope')
            ->assertStatus(422);
    }

    public function test_approve_changes_status_and_counts_immediately(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $tool = Tool::firstWhere('name', 'Midjourney');
        $ownerId = User::where('email', 'ivan@admin.local')->value('id');

        $before = $this->dashboardCounts();

        $this->withHeaders($this->statefulHeaders())
            ->postJson("/api/admin/tools/{$tool->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $this->assertDatabaseHas('tools', [
            'id' => $tool->id,
            'status' => 'approved',
            'reviewed_by' => $ownerId,
        ]);

        $after = $this->dashboardCounts();

        $this->assertSame($before['approved'] + 1, $after['approved']);
        $this->assertSame($before['pending'] - 1, $after['pending']);
        $this->assertSame($before['total'], $after['total']);
    }

    public function test_reject_requires_a_reason(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $tool = Tool::firstWhere('name', 'Cursor');

        $this->withHeaders($this->statefulHeaders())
            ->postJson("/api/admin/tools/{$tool->id}/reject", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors('reason');
    }

    public function test_reject_changes_status_reason_and_counts_immediately(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $tool = Tool::firstWhere('name', 'Midjourney');

        $before = $this->dashboardCounts();

        $this->withHeaders($this->statefulHeaders())
            ->postJson("/api/admin/tools/{$tool->id}/reject", ['reason' => 'Not a good fit for the team.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath('data.rejection_reason', 'Not a good fit for the team.');

        $this->assertDatabaseHas('tools', [
            'id' => $tool->id,
            'status' => 'rejected',
            'rejection_reason' => 'Not a good fit for the team.',
        ]);

        $after = $this->dashboardCounts();

        $this->assertSame($before['rejected'] + 1, $after['rejected']);
        $this->assertSame($before['pending'] - 1, $after['pending']);
    }

    public function test_delete_changes_counts_immediately(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $tool = Tool::firstWhere('name', 'ChatGPT');

        $before = $this->dashboardCounts();

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/tools/{$tool->id}")
            ->assertNoContent();

        $after = $this->dashboardCounts();

        $this->assertSame($before['approved'] - 1, $after['approved']);
        $this->assertSame($before['total'] - 1, $after['total']);
    }

    public function test_approve_and_reject_are_audited_and_visible_in_audit_logs(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $midjourney = Tool::firstWhere('name', 'Midjourney');
        $cursor = Tool::firstWhere('name', 'Cursor');

        $this->withHeaders($this->statefulHeaders())
            ->postJson("/api/admin/tools/{$midjourney->id}/approve")
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson("/api/admin/tools/{$cursor->id}/reject", ['reason' => 'Duplicate.'])
            ->assertOk();

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'tool_approved',
            'subject_type' => Tool::class,
            'subject_id' => $midjourney->id,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'tool_rejected',
            'subject_type' => Tool::class,
            'subject_id' => $cursor->id,
        ]);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/audit-logs')
            ->assertOk()
            ->assertJsonFragment(['action' => 'tool_approved'])
            ->assertJsonFragment(['action' => 'tool_rejected']);
    }

    public function test_author_sees_rejection_reason_of_own_rejected_tool(): void
    {
        $perplexity = Tool::firstWhere('name', 'Perplexity');
        $this->loginAs('petar@backend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson("/api/tools/{$perplexity->id}")
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath('data.rejection_reason', 'Duplicate of an existing search recommendation.');
    }
}