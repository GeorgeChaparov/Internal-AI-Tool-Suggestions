<?php

namespace Tests\Feature;

use App\Models\Tool;
use App\Models\ToolImage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ToolImageTest extends TestCase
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

    private function pngChunk(string $type, string $data): string
    {
        return pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));
    }

    private function png(int $width, int $height): UploadedFile
    {
        $scanlines = '';
        for ($y = 0; $y < $height; $y++) {
            $scanlines .= "\x00".random_bytes($width * 3);
        }

        $png = "\x89PNG\r\n\x1a\n"
            .$this->pngChunk('IHDR', pack('NNCCCCC', $width, $height, 8, 2, 0, 0, 0))
            .$this->pngChunk('IDAT', gzcompress($scanlines))
            .$this->pngChunk('IEND', '');

        return UploadedFile::fake()->createWithContent('screenshot.png', $png);
    }

    public function test_guest_cannot_upload_or_delete_images(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->post('/api/tools/1/images', [])
            ->assertUnauthorized();

        $this->withHeaders($this->statefulHeaders())
            ->delete('/api/tools/1/images/1')
            ->assertUnauthorized();
    }

    public function test_author_can_upload_image_to_own_tool(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $tool = Tool::firstWhere('name', 'Midjourney');
        $elenaId = User::where('email', 'elena@frontend.local')->value('id');

        $this->withHeaders($this->statefulHeaders())
            ->post("/api/tools/{$tool->id}/images", ['image' => $this->png(8, 8)])
            ->assertCreated()
            ->assertJsonStructure(['data' => ['id', 'url', 'original_name', 'sort_order', 'created_at']])
            ->assertJsonPath('data.original_name', 'screenshot.png')
            ->assertJsonPath('data.sort_order', 1);

        $image = ToolImage::firstWhere('tool_id', $tool->id);

        $this->assertNotNull($image);
        $this->assertStringStartsWith('tools/', $image->path);
        $this->assertStringEndsWith('.png', $image->path);
        Storage::disk('public')->assertExists($image->path);
        $this->assertDatabaseHas('tool_images', ['id' => $image->id, 'tool_id' => $tool->id]);

        $this->withHeaders($this->statefulHeaders())
            ->getJson("/api/tools/{$tool->id}")
            ->assertOk()
            ->assertJsonCount(1, 'data.images');

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'tool_image_uploaded',
            'user_id' => $elenaId,
            'subject_type' => ToolImage::class,
            'subject_id' => $image->id,
        ]);
    }

    public function test_upload_requires_an_image_file(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $tool = Tool::firstWhere('name', 'Midjourney');

        $this->withHeaders($this->statefulHeaders())
            ->post("/api/tools/{$tool->id}/images", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors('image');
    }

    public function test_svg_upload_is_rejected(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $tool = Tool::firstWhere('name', 'Midjourney');

        $this->withHeaders($this->statefulHeaders())
            ->post("/api/tools/{$tool->id}/images", [
                'image' => UploadedFile::fake()->createWithContent('icon.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('image');

        $this->assertDatabaseCount('tool_images', 0);
        $this->assertEmpty(Storage::disk('public')->allFiles());
    }

    public function test_oversized_image_is_rejected(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $tool = Tool::firstWhere('name', 'Midjourney');

        $this->withHeaders($this->statefulHeaders())
            ->post("/api/tools/{$tool->id}/images", ['image' => $this->png(1000, 800)])
            ->assertStatus(422)
            ->assertJsonValidationErrors('image');

        $this->assertDatabaseCount('tool_images', 0);
        $this->assertEmpty(Storage::disk('public')->allFiles());
    }

    public function test_sixth_image_is_rejected(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $tool = Tool::firstWhere('name', 'Midjourney');
        ToolImage::factory()->count(5)->create(['tool_id' => $tool->id]);

        $this->withHeaders($this->statefulHeaders())
            ->post("/api/tools/{$tool->id}/images", ['image' => $this->png(8, 8)])
            ->assertStatus(422)
            ->assertJsonValidationErrors('image');

        $this->assertDatabaseCount('tool_images', 5);
    }

    public function test_non_owner_upload_to_approved_tool_resets_it_to_pending(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $copilot = Tool::firstWhere('name', 'GitHub Copilot');

        $this->withHeaders($this->statefulHeaders())
            ->post("/api/tools/{$copilot->id}/images", ['image' => $this->png(8, 8)])
            ->assertCreated();

        $this->assertDatabaseHas('tools', ['id' => $copilot->id, 'status' => 'pending']);
    }

    public function test_owner_upload_keeps_tool_approved(): void
    {
        Storage::fake('public');
        $this->loginAs('ivan@admin.local');
        $chatgpt = Tool::firstWhere('name', 'ChatGPT');

        $this->withHeaders($this->statefulHeaders())
            ->post("/api/tools/{$chatgpt->id}/images", ['image' => $this->png(8, 8)])
            ->assertCreated();

        $this->assertDatabaseHas('tools', ['id' => $chatgpt->id, 'status' => 'approved']);
    }

    public function test_non_author_non_owner_cannot_upload_image(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $chatgpt = Tool::firstWhere('name', 'ChatGPT');

        $this->withHeaders($this->statefulHeaders())
            ->post("/api/tools/{$chatgpt->id}/images", ['image' => $this->png(8, 8)])
            ->assertForbidden();

        $this->assertDatabaseCount('tool_images', 0);
    }

    public function test_upload_to_another_users_pending_tool_returns_404(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $cursor = Tool::firstWhere('name', 'Cursor');

        $this->withHeaders($this->statefulHeaders())
            ->post("/api/tools/{$cursor->id}/images", ['image' => $this->png(8, 8)])
            ->assertNotFound();
    }

    public function test_author_can_delete_image_and_file_is_removed(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $tool = Tool::firstWhere('name', 'Midjourney');
        $image = $tool->images()->create([
            'path' => 'tools/existing.jpg',
            'original_name' => 'existing.jpg',
            'sort_order' => 1,
        ]);
        Storage::disk('public')->put('tools/existing.jpg', 'content');
        $elenaId = User::where('email', 'elena@frontend.local')->value('id');

        $this->withHeaders($this->statefulHeaders())
            ->delete("/api/tools/{$tool->id}/images/{$image->id}")
            ->assertNoContent();

        $this->assertDatabaseMissing('tool_images', ['id' => $image->id]);
        Storage::disk('public')->assertMissing('tools/existing.jpg');

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'tool_image_deleted',
            'user_id' => $elenaId,
            'subject_type' => ToolImage::class,
            'subject_id' => $image->id,
        ]);
    }

    public function test_owner_can_delete_any_image(): void
    {
        Storage::fake('public');
        $this->loginAs('ivan@admin.local');
        $chatgpt = Tool::firstWhere('name', 'ChatGPT');
        $image = $chatgpt->images()->create([
            'path' => 'tools/petar.jpg',
            'original_name' => 'petar.jpg',
            'sort_order' => 1,
        ]);
        Storage::disk('public')->put('tools/petar.jpg', 'content');

        $this->withHeaders($this->statefulHeaders())
            ->delete("/api/tools/{$chatgpt->id}/images/{$image->id}")
            ->assertNoContent();

        $this->assertDatabaseMissing('tool_images', ['id' => $image->id]);
        Storage::disk('public')->assertMissing('tools/petar.jpg');
    }

    public function test_non_author_non_owner_cannot_delete_image(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $chatgpt = Tool::firstWhere('name', 'ChatGPT');
        $image = $chatgpt->images()->create([
            'path' => 'tools/petar.jpg',
            'original_name' => 'petar.jpg',
            'sort_order' => 1,
        ]);

        $this->withHeaders($this->statefulHeaders())
            ->delete("/api/tools/{$chatgpt->id}/images/{$image->id}")
            ->assertForbidden();

        $this->assertDatabaseHas('tool_images', ['id' => $image->id]);
    }

    public function test_image_of_another_tool_returns_404(): void
    {
        Storage::fake('public');
        $this->loginAs('elena@frontend.local');
        $midjourney = Tool::firstWhere('name', 'Midjourney');
        $chatgpt = Tool::firstWhere('name', 'ChatGPT');
        $image = $chatgpt->images()->create([
            'path' => 'tools/petar.jpg',
            'original_name' => 'petar.jpg',
            'sort_order' => 1,
        ]);

        $this->withHeaders($this->statefulHeaders())
            ->delete("/api/tools/{$midjourney->id}/images/{$image->id}")
            ->assertNotFound();

        $this->assertDatabaseHas('tool_images', ['id' => $image->id]);
    }
}