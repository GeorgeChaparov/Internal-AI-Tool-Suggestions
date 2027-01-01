<?php

namespace Tests\Feature;

use App\Models\Tool;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProfileTest extends TestCase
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

    public function test_guest_cannot_fetch_profile_tools(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/profile/tools')
            ->assertUnauthorized();
    }

    public function test_user_only_sees_their_own_tools(): void
    {
        $user = User::firstWhere('email', 'elena@frontend.local');
        $other = User::firstWhere('email', 'petar@backend.local');

        $mineApproved = Tool::factory()->create([
            'created_by' => $user->id,
            'status' => 'approved',
        ]);
        $minePending = Tool::factory()->create([
            'created_by' => $user->id,
            'status' => 'pending',
        ]);
        $mineRejected = Tool::factory()->create([
            'created_by' => $user->id,
            'status' => 'rejected',
        ]);
        $theirs = Tool::factory()->create([
            'created_by' => $other->id,
            'status' => 'approved',
        ]);

        $this->loginAs('elena@frontend.local');

        $response = $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/profile/tools')
            ->assertOk();

        $ids = collect($response->json('data'))->pluck('id');

        $this->assertTrue($ids->contains($mineApproved->id));
        $this->assertTrue($ids->contains($minePending->id));
        $this->assertTrue($ids->contains($mineRejected->id));
        $this->assertFalse($ids->contains($theirs->id));
    }

    public function test_user_without_tools_gets_empty_list(): void
    {
        $user = User::factory()->create();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => $user->email,
                'password' => 'password',
            ])
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/profile/tools')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }
}