<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Tag\StoreTagRequest;
use App\Http\Requests\Tag\UpdateTagRequest;
use App\Http\Resources\TagResource;
use App\Models\Tag;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;

class TagController extends Controller
{
    private const CACHE_KEY = 'tags';

    public function index(): AnonymousResourceCollection
    {
        $tags = Cache::rememberForever(
            self::CACHE_KEY,
            fn () => Tag::orderBy('name')->get(),
        );

        return TagResource::collection($tags);
    }

    public function store(StoreTagRequest $request): \Illuminate\Http\JsonResponse
    {
        $tag = Tag::create($request->validated());

        Cache::forget(self::CACHE_KEY);

        return TagResource::make($tag)->response()->setStatusCode(201);
    }

    public function update(UpdateTagRequest $request, Tag $tag): TagResource
    {
        Gate::authorize('update', $tag);

        $tag->update($request->validated());

        Cache::forget(self::CACHE_KEY);

        return TagResource::make($tag);
    }

    public function destroy(Tag $tag)
    {
        Gate::authorize('delete', $tag);

        $tag->delete();

        Cache::forget(self::CACHE_KEY);

        return response()->noContent();
    }
}