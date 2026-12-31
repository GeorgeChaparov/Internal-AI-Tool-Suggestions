<?php

namespace App\Http\Resources;

use App\Models\ToolLink;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ToolResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'url' => $this->url,
            'docs_url' => $this->docs_url,
            'docs_markdown' => $this->docs_markdown,
            'description' => $this->description,
            'usage' => $this->usage,
            'examples' => $this->examples,
            'difficulty' => $this->difficulty,
            'status' => $this->status,
            'rejection_reason' => $this->rejection_reason,
            'author' => $this->whenLoaded('creator', fn () => [
                'id' => $this->creator->id,
                'name' => $this->creator->name,
            ]),
            'categories' => CategoryResource::collection($this->whenLoaded('categories')),
            'tags' => TagResource::collection($this->whenLoaded('tags')),
            'roles' => RoleResource::collection($this->whenLoaded('roles')),
            'links' => $this->whenLoaded('links', fn () => $this->links->map(fn (ToolLink $link) => [
                'id' => $link->id,
                'type' => $link->type,
                'url' => $link->url,
                'label' => $link->label,
            ])),
            'images' => $this->whenLoaded('images', fn () => ToolImageResource::collection($this->images)),
            'created_at' => $this->created_at,
        ];
    }
}