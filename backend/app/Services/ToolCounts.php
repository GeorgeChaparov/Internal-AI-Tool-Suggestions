<?php

namespace App\Services;

use App\Models\Tool;
use Illuminate\Support\Facades\Cache;

class ToolCounts
{
    public const CACHE_KEY = 'tool_counts_by_status';

    /**
     * @return array<string, int>
     */
    public function byStatus(): array
    {
        return Cache::rememberForever(self::CACHE_KEY, fn (): array => [
            'pending' => Tool::where('status', 'pending')->count(),
            'approved' => Tool::where('status', 'approved')->count(),
            'rejected' => Tool::where('status', 'rejected')->count(),
        ]);
    }

    public function flush(): void
    {
        Cache::forget(self::CACHE_KEY);
    }
}