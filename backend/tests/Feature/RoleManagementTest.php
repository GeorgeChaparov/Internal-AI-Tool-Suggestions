<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Tool;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoleManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    public function test_owner_can_create_a_role(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/roles', ['name' => 'security'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'security');

        $this->assertDatabaseHas('roles', ['name' => 'security']);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/roles')
            ->assertOk()
            ->assertJsonFragment(['name' => 'security']);
    }

    public function test_guest_cannot_create_or_delete_roles(): void
    {
        $role = Role::firstWhere('name', 'qa');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/roles', ['name' => 'security'])
            ->assertUnauthorized();

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/roles/{$role->id}")
            ->assertUnauthorized();
    }

    public function test_non_owner_cannot_create_or_delete_roles(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();
        $role = Role::firstWhere('name', 'qa');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/roles', ['name' => 'security'])
            ->assertForbidden();

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/roles/{$role->id}")
            ->assertForbidden();
    }

    public function test_role_name_is_required(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/roles', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }

    public function test_role_name_is_case_insensitively_unique(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/roles', ['name' => 'QA'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/roles', ['name' => 'qa'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }

    public function test_owner_can_delete_a_role_without_users_or_tools(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $role = Role::factory()->create();

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/roles/{$role->id}")
            ->assertNoContent();

        $this->assertDatabaseMissing('roles', ['id' => $role->id]);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/roles')
            ->assertOk()
            ->assertJsonMissing(['name' => $role->name]);
    }

    public function test_owner_cannot_delete_role_with_users(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $role = Role::firstWhere('name', 'frontend');

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/roles/{$role->id}")
            ->assertStatus(422)
            ->assertJson(['message' => 'This role is assigned to users and cannot be deleted.']);

        $this->assertDatabaseHas('roles', ['id' => $role->id]);
    }

    public function test_owner_cannot_delete_role_with_tools(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();
        $role = Role::factory()->create();
        $role->tools()->attach(Tool::factory()->create());

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson("/api/roles/{$role->id}")
            ->assertStatus(422)
            ->assertJson(['message' => 'This role is used by tools and cannot be deleted.']);

        $this->assertDatabaseHas('roles', ['id' => $role->id]);
    }
}