<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreUserRequest;
use App\Http\Requests\Admin\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\TwoFactorService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class UserController extends Controller
{
    private const PER_PAGE = 20;

    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly TwoFactorService $twoFactor,
    ) {
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'role' => ['nullable', 'string', 'exists:roles,name'],
        ]);

        $users = User::query()
            ->with('role')
            ->when($filters['search'] ?? null, fn (Builder $query, string $search) => $query->where(
                fn (Builder $query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
            ))
            ->when($filters['role'] ?? null, fn (Builder $query, string $role) => $query->whereHas('role', fn (Builder $query) => $query->where('name', $role)))
            ->orderBy('name')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return UserResource::collection($users);
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $role = Role::where('name', $request->validated('role'))->sole();

        $user = User::create([
            'name' => $request->validated('name'),
            'email' => $request->validated('email'),
            'role_id' => $role->id,
            'password' => $request->validated('password'),
            'is_active' => true,
        ]);

        $this->auditLogger->log('user_created', $request->user(), $user, [
            'name' => $user->name,
            'email' => $user->email,
            'role' => $role->name,
        ], $request->ip());

        return UserResource::make($user->load('role'))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateUserRequest $request, User $user): UserResource|JsonResponse
    {
        $data = $request->validated();

        if ($this->wouldRemoveLastActiveOwner($user, $data)) {
            return response()->json([
                'message' => 'The last active owner cannot be deactivated or demoted.',
            ], 422);
        }

        $changes = [];

        if (array_key_exists('name', $data)) {
            $user->name = $data['name'];
            $changes['name'] = $data['name'];
        }

        if (array_key_exists('email', $data)) {
            $user->email = $data['email'];
            $changes['email'] = $data['email'];
        }

        if (array_key_exists('role', $data)) {
            $role = Role::where('name', $data['role'])->sole();
            $user->role_id = $role->id;
            $changes['role'] = $role->name;
        }

        if (array_key_exists('is_active', $data)) {
            $user->is_active = $data['is_active'];
            $changes['is_active'] = $data['is_active'];
        }

        if (array_key_exists('password', $data)) {
            $user->password = $data['password'];
        }

        $user->save();

        if ($changes !== []) {
            $this->auditLogger->log('user_updated', $request->user(), $user, $changes, $request->ip());
        }

        return UserResource::make($user->load('role'));
    }

    public function resetTwoFactor(Request $request, User $user): JsonResponse
    {
        $user->update([
            'two_factor_method' => null,
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
        ]);

        $this->twoFactor->forgetEmailCode($user);

        $this->auditLogger->log('user_2fa_reset', $request->user(), $user, ip: $request->ip());

        return response()->json(['message' => 'Two-factor authentication has been reset.']);
    }

    private function wouldRemoveLastActiveOwner(User $user, array $data): bool
    {
        if ($user->role?->name !== 'owner' || ! $user->is_active) {
            return false;
        }

        $deactivating = array_key_exists('is_active', $data) && ! $data['is_active'];
        $demoting = array_key_exists('role', $data) && $data['role'] !== 'owner';

        if (! $deactivating && ! $demoting) {
            return false;
        }

        return ! User::query()
            ->where('role_id', $user->role_id)
            ->where('is_active', true)
            ->whereKeyNot($user->id)
            ->exists();
    }
}