<?php

use App\Http\Controllers\Api\Admin\AuditLogController as AdminAuditLogController;
use App\Http\Controllers\Api\Admin\ToolController as AdminToolController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\TagController;
use App\Http\Controllers\Api\ToolController;
use App\Http\Controllers\Api\TwoFactorController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok']));

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1,login');

Route::post('/2fa/verify', [TwoFactorController::class, 'verify'])->middleware('throttle:10,1,verify');
Route::post('/2fa/resend', [TwoFactorController::class, 'resend'])->middleware('throttle:3,1,resend');

Route::middleware(['auth:sanctum', 'active', 'twofactor'])->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::get('/profile/tools', [ProfileController::class, 'tools']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/dashboard', [DashboardController::class, 'show']);

    Route::post('/2fa/setup/{method}', [TwoFactorController::class, 'setup']);
    Route::post('/2fa/confirm', [TwoFactorController::class, 'confirm']);
    Route::delete('/2fa', [TwoFactorController::class, 'disable']);

    Route::get('/roles', [RoleController::class, 'index']);
    Route::post('/roles', [RoleController::class, 'store'])->middleware('role:owner');
    Route::delete('/roles/{role}', [RoleController::class, 'destroy'])->middleware('role:owner');

    Route::get('/categories', [CategoryController::class, 'index']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::patch('/categories/{category}', [CategoryController::class, 'update']);
    Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);

    Route::get('/tags', [TagController::class, 'index']);
    Route::post('/tags', [TagController::class, 'store']);
    Route::patch('/tags/{tag}', [TagController::class, 'update']);
    Route::delete('/tags/{tag}', [TagController::class, 'destroy']);

    Route::get('/tools', [ToolController::class, 'index']);
    Route::get('/tools/filter-options', [ToolController::class, 'filterOptions']);
    Route::post('/tools', [ToolController::class, 'store']);
    Route::get('/tools/{tool}', [ToolController::class, 'show']);
    Route::patch('/tools/{tool}', [ToolController::class, 'update']);
    Route::delete('/tools/{tool}', [ToolController::class, 'destroy']);
    Route::post('/tools/{tool}/images', [ToolController::class, 'storeImage']);
    Route::delete('/tools/{tool}/images/{image}', [ToolController::class, 'destroyImage']);

    Route::middleware('role:owner')->prefix('admin')->group(function () {
        Route::get('/tools', [AdminToolController::class, 'index']);
        Route::get('/tools/filter-options', [AdminToolController::class, 'filterOptions']);
        Route::post('/tools/{tool}/approve', [AdminToolController::class, 'approve']);
        Route::post('/tools/{tool}/reject', [AdminToolController::class, 'reject']);
        Route::get('/audit-logs', [AdminAuditLogController::class, 'index']);

        Route::get('/users', [AdminUserController::class, 'index']);
        Route::post('/users', [AdminUserController::class, 'store']);
        Route::patch('/users/{user}', [AdminUserController::class, 'update']);
        Route::post('/users/{user}/reset-2fa', [AdminUserController::class, 'resetTwoFactor']);
    });
});