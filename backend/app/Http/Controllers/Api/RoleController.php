<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Role\StoreRoleRequest;
use App\Http\Resources\RoleResource;
use App\Models\Role;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class RoleController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        return RoleResource::collection(Role::orderBy('name')->get());
    }

    public function store(StoreRoleRequest $request): \Illuminate\Http\JsonResponse
    {
        $role = Role::create($request->validated());

        return RoleResource::make($role)->response()->setStatusCode(201);
    }

    public function destroy(Role $role)
    {
        if ($role->users()->exists()) {
            return response()->json([
                'message' => 'This role is assigned to users and cannot be deleted.',
            ], 422);
        }

        if ($role->tools()->exists()) {
            return response()->json([
                'message' => 'This role is used by tools and cannot be deleted.',
            ], 422);
        }

        $role->delete();

        return response()->noContent();
    }
}