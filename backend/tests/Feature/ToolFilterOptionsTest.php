<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Tag;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ToolFilterOptionsTest extends TestCase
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
    private function filterOptions(string $uri): array
    {
        $data = $this->withHeaders($this->statefulHeaders())
            ->getJson($uri)
            ->assertOk()
            ->json('data');

        $this->assertIsArray($data);

        return $data;
    }

    public function test_guest_cannot_access_filter_options_endpoints(): void
    {
        $this->withHeaders($this->statefulHeaders())->getJson('/api/tools/filter-options')->assertUnauthorized();
        $this->withHeaders($this->statefulHeaders())->getJson('/api/admin/tools/filter-options')->assertUnauthorized();
    }

    public function test_non_owner_gets_403_on_admin_filter_options(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/tools/filter-options')
            ->assertForbidden();
    }

    public function test_filter_options_reject_invalid_filters(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools/filter-options?role=nope')
            ->assertStatus(422);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools/filter-options?category=999999')
            ->assertStatus(422);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools/filter-options?tags[]=999999')
            ->assertStatus(422);

        $this->loginAs('ivan@admin.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/tools/filter-options?status=nope')
            ->assertStatus(422);
    }

    public function test_non_owner_filter_options_only_include_visible_tools(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $data = $this->filterOptions('/api/tools/filter-options');

        $this->assertSame(['backend', 'designer', 'frontend', 'pm', 'qa'], $data['roles']);

        foreach (['Code Assistance', 'Writing & Content', 'Image & Video', 'Productivity & Automation'] as $name) {
            $this->assertContains(Category::firstWhere('name', $name)->id, $data['categories']);
        }

        $this->assertNotContains(Category::firstWhere('name', 'Data & Analytics')->id, $data['categories']);

        foreach (['paid', 'freemium', 'llm', 'open-source', 'self-hosted', 'automation', 'api'] as $name) {
            $this->assertContains(Tag::firstWhere('name', $name)->id, $data['tags']);
        }

        $this->assertNotContains(Tag::firstWhere('name', 'search')->id, $data['tags']);
    }

    public function test_category_filter_narrows_roles_facet(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $codeAssistance = Category::firstWhere('name', 'Code Assistance')->id;

        $data = $this->filterOptions('/api/tools/filter-options?category='.$codeAssistance);

        $this->assertSame(['backend', 'frontend', 'pm'], $data['roles']);

        $data = $this->filterOptions('/api/tools/filter-options?category='.$codeAssistance.'&role=qa');

        $this->assertSame(['backend', 'frontend', 'pm', 'qa'], $data['roles']);
    }

    public function test_role_filter_narrows_categories_facet(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $data = $this->filterOptions('/api/tools/filter-options?role=backend');

        $this->assertContains('backend', $data['roles']);

        foreach (['Code Assistance', 'Writing & Content', 'Image & Video', 'Productivity & Automation'] as $name) {
            $this->assertContains(Category::firstWhere('name', $name)->id, $data['categories']);
        }

        $this->assertNotContains(Category::firstWhere('name', 'Data & Analytics')->id, $data['categories']);
    }

    public function test_selected_values_are_always_present_when_nothing_matches(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $imageVideo = Category::firstWhere('name', 'Image & Video')->id;
        $writing = Category::firstWhere('name', 'Writing & Content')->id;
        $search = Tag::firstWhere('name', 'search')->id;

        $data = $this->filterOptions('/api/tools/filter-options?role=qa&category='.$imageVideo);

        $this->assertSame(['backend', 'designer', 'frontend', 'qa'], $data['roles']);
        $this->assertSame([$writing, $imageVideo], $data['categories']);

        $data = $this->filterOptions('/api/tools/filter-options?role=qa&category='.$imageVideo.'&tags[]='.$search);

        $this->assertSame(['qa'], $data['roles']);
        $this->assertSame([$imageVideo], $data['categories']);
        $this->assertSame([$search], $data['tags']);
    }

    public function test_admin_filter_options_respect_selected_status(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $data = $this->filterOptions('/api/admin/tools/filter-options');

        $statuses = $data['statuses'];
        sort($statuses);
        $this->assertSame(['approved', 'pending', 'rejected'], $statuses);
        $this->assertSame(['backend', 'data_scientist', 'designer', 'frontend', 'pm', 'qa'], $data['roles']);
        $this->assertCount(5, $data['categories']);

        $data = $this->filterOptions('/api/admin/tools/filter-options?status=pending');

        $this->assertSame(['backend', 'data_scientist', 'designer', 'frontend'], $data['roles']);
        $this->assertContains(Category::firstWhere('name', 'Image & Video')->id, $data['categories']);
        $this->assertContains(Category::firstWhere('name', 'Code Assistance')->id, $data['categories']);
        $this->assertContains(Category::firstWhere('name', 'Data & Analytics')->id, $data['categories']);
        $this->assertNotContains(Category::firstWhere('name', 'Writing & Content')->id, $data['categories']);
        $this->assertNotContains(Category::firstWhere('name', 'Productivity & Automation')->id, $data['categories']);
        $this->assertContains('pending', $data['statuses']);

        $data = $this->filterOptions('/api/admin/tools/filter-options?status=rejected&role=owner');

        $this->assertSame(['rejected'], $data['statuses']);
        $this->assertSame(['data_scientist', 'pm', 'owner'], $data['roles']);
    }
}