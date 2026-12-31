<?php

namespace App\Models;

use Database\Factories\ToolLinkFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['tool_id', 'type', 'url', 'label'])]
class ToolLink extends Model
{
    /** @use HasFactory<ToolLinkFactory> */
    use HasFactory;

    public function tool(): BelongsTo
    {
        return $this->belongsTo(Tool::class);
    }
}