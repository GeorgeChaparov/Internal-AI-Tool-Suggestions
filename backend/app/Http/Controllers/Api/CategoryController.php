<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Category\StoreCategoryRequest;
use App\Http\Requests\Category\UpdateCategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;

class CategoryController extends Controller
{
    private const CACHE_KEY = 'categories';

    public function index(): AnonymousResourceCollection
    {
        $categories = Cache::rememberForever(
            self::CACHE_KEY,
            fn () => Category::orderBy('name')->get(),
        );

        return CategoryResource::collection($categories);
    }

    public function store(StoreCategoryRequest $request): \Illuminate\Http\JsonResponse
    {
        $category = Category::create($request->validated());

        Cache::forget(self::CACHE_KEY);

        return CategoryResource::make($category)->response()->setStatusCode(201);
    }

    public function update(UpdateCategoryRequest $request, Category $category): CategoryResource
    {
        Gate::authorize('update', $category);

        $category->update($request->validated());

        Cache::forget(self::CACHE_KEY);

        return CategoryResource::make($category);
    }

    public function destroy(Category $category)
    {
        Gate::authorize('delete', $category);

        if ($category->tools()->exists()) {
            return response()->json([
                'message' => 'This category has tools and cannot be deleted.',
            ], 422);
        }

        $category->delete();

        Cache::forget(self::CACHE_KEY);

        return response()->noContent();
    }
}