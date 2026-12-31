<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Role;
use App\Models\Tag;
use App\Models\Tool;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SchemaAndSeedTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_seeds_all_seven_roles(): void
    {
        $this->assertSame(
            ['backend', 'data_scientist', 'designer', 'frontend', 'owner', 'pm', 'qa'],
            Role::orderBy('name')->pluck('name')->all()
        );
    }

    public function test_seeds_three_users_with_their_roles(): void
    {
        $expected = [
            'ivan@admin.local' => ['Иван Иванов', 'owner'],
            'elena@frontend.local' => ['Елена Петрова', 'frontend'],
            'petar@backend.local' => ['Петър Георгиев', 'backend'],
        ];

        $this->assertSame(count($expected), User::count());

        foreach ($expected as $email => [$name, $role]) {
            $user = User::where('email', $email)->with('role')->firstOrFail();

            $this->assertSame($name, $user->name);
            $this->assertSame($role, $user->role->name);
            $this->assertTrue($user->is_active);
            $this->assertNull($user->two_factor_method);
        }
    }

    public function test_seeds_categories_tags_and_tools(): void
    {
        $this->assertSame(5, Category::count());
        $this->assertSame(8, Tag::count());
        $this->assertSame(10, Tool::count());
    }

    public function test_seeded_tools_have_mixed_statuses(): void
    {
        $statuses = Tool::pluck('status')->unique()->sort()->values()->all();

        $this->assertSame(['approved', 'pending', 'rejected'], $statuses);
    }

    public function test_every_tool_has_at_least_one_category_and_role(): void
    {
        foreach (Tool::withCount(['categories', 'roles'])->get() as $tool) {
            $this->assertGreaterThanOrEqual(1, $tool->categories_count, "Tool {$tool->name} has no category");
            $this->assertGreaterThanOrEqual(1, $tool->roles_count, "Tool {$tool->name} has no role");
        }
    }

    public function test_tool_relations_work(): void
    {
        $copilot = Tool::where('slug', 'github-copilot')->firstOrFail();

        $this->assertSame('Code Assistance', $copilot->categories->first()->name);
        $this->assertSame('paid', $copilot->tags->first()->name);
        $this->assertSame('Елена Петрова', $copilot->creator->name);
        $this->assertSame('Иван Иванов', $copilot->reviewer->name);
        $this->assertGreaterThanOrEqual(1, $copilot->links()->count());
    }

    public function test_owner_tools_are_approved_without_review_and_rejected_tool_has_reason(): void
    {
        $claude = Tool::where('slug', 'claude')->firstOrFail();
        $this->assertSame('approved', $claude->status);
        $this->assertNull($claude->reviewed_by);

        $perplexity = Tool::where('slug', 'perplexity')->firstOrFail();
        $this->assertSame('rejected', $perplexity->status);
        $this->assertNotNull($perplexity->rejection_reason);
        $this->assertNotNull($perplexity->reviewed_at);
    }

    public function test_user_relations_work(): void
    {
        $ivan = User::where('email', 'ivan@admin.local')->firstOrFail();

        $this->assertSame(2, $ivan->tools()->count());
        $this->assertSame(5, $ivan->reviewedTools()->count());
    }
}