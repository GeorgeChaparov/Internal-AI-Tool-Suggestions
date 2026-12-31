<?php

use App\Http\Controllers\Api\Admin\AuditLogController as AdminAuditLogController;
use App\Http\Controllers\Api\Admin\ToolController as AdminToolController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\TagController;
use App\Http\Controllers\Api\ToolController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok']));

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/dashboard', [DashboardController::class, 'show']);

    Route::get('/roles', [RoleController::class, 'index']);

    Route::get('/categories', [CategoryController::class, 'index']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::patch('/categories/{category}', [CategoryController::class, 'update']);
    Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);

    Route::get('/tags', [TagController::class, 'index']);
    Route::post('/tags', [TagController::class, 'store']);
    Route::patch('/tags/{tag}', [TagController::class, 'update']);
    Route::delete('/tags/{tag}', [TagController::class, 'destroy']);

    Route::get('/tools', [ToolController::class, 'index']);
    Route::post('/tools', [ToolController::class, 'store']);
    Route::get('/tools/{tool}', [ToolController::class, 'show']);
    Route::patch('/tools/{tool}', [ToolController::class, 'update']);
    Route::delete('/tools/{tool}', [ToolController::class, 'destroy']);
    Route::post('/tools/{tool}/images', [ToolController::class, 'storeImage']);
    Route::delete('/tools/{tool}/images/{image}', [ToolController::class, 'destroyImage']);

    Route::middleware('role:owner')->prefix('admin')->group(function () {
        Route::get('/tools', [AdminToolController::class, 'index']);
        Route::post('/tools/{tool}/approve', [AdminToolController::class, 'approve']);
        Route::post('/tools/{tool}/reject', [AdminToolController::class, 'reject']);
        Route::get('/audit-logs', [AdminAuditLogController::class, 'index']);
    });
});