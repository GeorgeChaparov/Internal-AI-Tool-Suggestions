<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Role;
use App\Models\Tag;
use App\Models\Tool;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class ToolSeeder extends Seeder
{
    public function run(): void
    {
        $owner = User::where('email', 'ivan@admin.local')->sole();
        $elena = User::where('email', 'elena@frontend.local')->sole();
        $petar = User::where('email', 'petar@backend.local')->sole();

        $tools = [
            [
                'name' => 'GitHub Copilot',
                'url' => 'https://github.com/features/copilot',
                'description' => 'AI pair programmer that suggests code inside the editor.',
                'usage' => 'Install the extension in VS Code or JetBrains and accept inline suggestions.',
                'examples' => 'Inline code completion, test generation, code explanations.',
                'difficulty' => 'intermediate',
                'status' => 'approved',
                'author' => $elena,
                'reviewer' => $owner,
                'categories' => ['Code Assistance'],
                'roles' => ['backend', 'frontend'],
                'tags' => ['paid'],
                'links' => [
                    ['type' => 'docs', 'url' => 'https://docs.github.com/en/copilot', 'label' => 'Documentation'],
                ],
            ],
            [
                'name' => 'Claude',
                'url' => 'https://claude.ai',
                'description' => 'Conversational AI assistant for writing, analysis and coding.',
                'usage' => 'Ask questions in chat, upload documents and request code or text.',
                'examples' => 'Code review, long document summaries, drafting emails.',
                'difficulty' => 'beginner',
                'status' => 'approved',
                'author' => $owner,
                'reviewer' => null,
                'categories' => ['Writing & Content', 'Code Assistance'],
                'roles' => ['backend', 'frontend', 'pm'],
                'tags' => ['freemium', 'llm'],
                'links' => [],
            ],
            [
                'name' => 'ChatGPT',
                'url' => 'https://chatgpt.com',
                'description' => 'General-purpose AI chatbot for text, images and analysis.',
                'usage' => 'Describe the task in the chat and iterate on the answer.',
                'examples' => 'Brainstorming, rewriting text, data formatting.',
                'difficulty' => 'beginner',
                'status' => 'approved',
                'author' => $petar,
                'reviewer' => $owner,
                'categories' => ['Writing & Content'],
                'roles' => ['frontend', 'qa', 'pm'],
                'tags' => ['freemium', 'llm'],
                'links' => [
                    ['type' => 'docs', 'url' => 'https://help.openai.com', 'label' => 'Help center'],
                ],
            ],
            [
                'name' => 'Midjourney',
                'url' => 'https://www.midjourney.com',
                'description' => 'AI image generator driven by text prompts.',
                'usage' => 'Send prompts through the web app and refine the results.',
                'examples' => 'Concept art, blog illustrations, mockups.',
                'difficulty' => 'beginner',
                'status' => 'pending',
                'author' => $elena,
                'reviewer' => null,
                'categories' => ['Image & Video'],
                'roles' => ['designer', 'frontend'],
                'tags' => ['paid'],
                'links' => [],
            ],
            [
                'name' => 'Stable Diffusion',
                'url' => 'https://stability.ai',
                'description' => 'Open-source image generation model that can run locally.',
                'usage' => 'Run a web UI locally with a compatible GPU or use a hosted API.',
                'examples' => 'Custom image styles, batch generation, fine-tuned models.',
                'difficulty' => 'advanced',
                'status' => 'approved',
                'author' => $petar,
                'reviewer' => $owner,
                'categories' => ['Image & Video'],
                'roles' => ['backend', 'designer'],
                'tags' => ['open-source', 'self-hosted'],
                'links' => [
                    ['type' => 'other', 'url' => 'https://github.com/CompVis/stable-diffusion', 'label' => 'Model repository'],
                ],
            ],
            [
                'name' => 'Cursor',
                'url' => 'https://cursor.com',
                'description' => 'AI-first code editor with chat and multi-file edits.',
                'usage' => 'Open a project and use the built-in chat or composer to edit code.',
                'examples' => 'Refactors across files, codebase Q&A.',
                'difficulty' => 'intermediate',
                'status' => 'pending',
                'author' => $petar,
                'reviewer' => null,
                'categories' => ['Code Assistance'],
                'roles' => ['backend', 'frontend'],
                'tags' => ['paid'],
                'links' => [],
            ],
            [
                'name' => 'Notion AI',
                'url' => 'https://www.notion.so/product/ai',
                'description' => 'AI features inside Notion for writing and summarising notes.',
                'usage' => 'Enable Notion AI in a workspace and use it in any page.',
                'examples' => 'Meeting notes summaries, action item extraction.',
                'difficulty' => 'beginner',
                'status' => 'approved',
                'author' => $elena,
                'reviewer' => $owner,
                'categories' => ['Productivity & Automation'],
                'roles' => ['pm', 'designer', 'frontend'],
                'tags' => ['paid'],
                'links' => [],
            ],
            [
                'name' => 'Perplexity',
                'url' => 'https://www.perplexity.ai',
                'description' => 'AI search engine that answers with cited sources.',
                'usage' => 'Type a question and review the cited answers.',
                'examples' => 'Quick research with sources.',
                'difficulty' => 'beginner',
                'status' => 'rejected',
                'rejection_reason' => 'Duplicate of an existing search recommendation.',
                'author' => $petar,
                'reviewer' => $owner,
                'categories' => ['Productivity & Automation'],
                'roles' => ['pm', 'data_scientist'],
                'tags' => ['freemium', 'search'],
                'links' => [],
            ],
            [
                'name' => 'LangSmith',
                'url' => 'https://smith.langchain.com',
                'description' => 'Observability and evaluation platform for LLM applications.',
                'usage' => 'Instrument an app with the SDK and trace runs in the dashboard.',
                'examples' => 'Trace debugging, eval suites, token usage tracking.',
                'difficulty' => 'advanced',
                'status' => 'pending',
                'author' => $petar,
                'reviewer' => null,
                'categories' => ['Data & Analytics', 'Code Assistance'],
                'roles' => ['backend', 'data_scientist'],
                'tags' => ['api', 'freemium'],
                'links' => [],
            ],
            [
                'name' => 'Zapier',
                'url' => 'https://zapier.com',
                'description' => 'Automation platform connecting apps with AI-powered actions.',
                'usage' => 'Build a zap connecting two apps and add AI steps.',
                'examples' => 'Auto-tag support emails, sync form entries to sheets.',
                'difficulty' => 'beginner',
                'status' => 'approved',
                'author' => $owner,
                'reviewer' => null,
                'categories' => ['Productivity & Automation'],
                'roles' => ['pm', 'backend'],
                'tags' => ['paid', 'automation', 'api'],
                'links' => [],
            ],
        ];

        foreach ($tools as $data) {
            $tool = Tool::updateOrCreate(
                ['slug' => Str::slug($data['name'])],
                [
                    'name' => $data['name'],
                    'url' => $data['url'],
                    'description' => $data['description'],
                    'usage' => $data['usage'],
                    'examples' => $data['examples'],
                    'difficulty' => $data['difficulty'],
                    'status' => $data['status'],
                    'rejection_reason' => $data['rejection_reason'] ?? null,
                    'created_by' => $data['author']->id,
                    'reviewed_by' => $data['reviewer']?->id,
                    'reviewed_at' => $data['reviewer'] !== null ? now() : null,
                ]
            );

            $tool->categories()->sync(
                Category::whereIn('name', $data['categories'])->pluck('id')
            );
            $tool->roles()->sync(
                Role::whereIn('name', $data['roles'])->pluck('id')
            );
            $tool->tags()->sync(
                Tag::whereIn('name', $data['tags'])->pluck('id')
            );

            $tool->links()->delete();
            foreach ($data['links'] as $link) {
                $tool->links()->create($link);
            }
        }
    }
}