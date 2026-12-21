<?php

use App\Http\Controllers\Api\ActivityLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ExchangeRateController;
use App\Http\Controllers\Api\ExpenseController;
use App\Http\Controllers\Api\GroupBalanceController;
use App\Http\Controllers\Api\GroupController;
use App\Http\Controllers\Api\GroupInvitationController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\SettlementController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
Route::post('/reset-password', [AuthController::class, 'resetPassword']);

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/user', function (Request $request) {
        return response()->json($request->user());
    });

    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/dashboard', [DashboardController::class, 'index']);
    Route::get('/activities', [ActivityLogController::class, 'globalIndex']);

    Route::get('/profile', [ProfileController::class, 'show']);
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::post('/profile/change-password', [ProfileController::class, 'changePassword']);

    Route::get('/settings', [SettingsController::class, 'show']);
    Route::put('/settings/preferences', [SettingsController::class, 'updatePreferences']);
    Route::delete('/settings/account', [SettingsController::class, 'destroyAccount']);

    Route::get('/groups', [GroupController::class, 'index']);
    Route::post('/groups', [GroupController::class, 'store']);
    Route::get('/groups/{group}', [GroupController::class, 'show']);
    Route::put('/groups/{group}', [GroupController::class, 'update']);
    Route::delete('/groups/{group}', [GroupController::class, 'destroy']);
    Route::post('/groups/{group}/leave', [GroupController::class, 'leave']);
    Route::delete('/groups/{group}/members/{user}', [GroupController::class, 'removeMember']);
    Route::post('/groups/{group}/transfer-admin', [GroupController::class, 'transferAdmin']);

    Route::post('/invitations/join', [GroupInvitationController::class, 'joinByCode']);

    Route::get('/exchange-rates', [ExchangeRateController::class, 'show']);

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markAsRead']);

    Route::scopeBindings()->group(function (): void {
        Route::get('/groups/{group}/expenses', [ExpenseController::class, 'index']);
        Route::post('/groups/{group}/expenses', [ExpenseController::class, 'store']);
        Route::get('/groups/{group}/expenses/{expense}', [ExpenseController::class, 'show']);
        Route::put('/groups/{group}/expenses/{expense}', [ExpenseController::class, 'update']);
        Route::delete('/groups/{group}/expenses/{expense}', [ExpenseController::class, 'destroy']);
        Route::get('/groups/{group}/expenses/{expense}/receipt', [ExpenseController::class, 'receipt']);

        Route::get('/groups/{group}/balances', [GroupBalanceController::class, 'show']);

        Route::get('/groups/{group}/settlements', [SettlementController::class, 'index']);
        Route::post('/groups/{group}/settlements', [SettlementController::class, 'store']);
        Route::post('/groups/{group}/settlements/{settlement}/confirm', [SettlementController::class, 'confirm']);
        Route::post('/groups/{group}/settlements/{settlement}/refuse', [SettlementController::class, 'refuse']);

        Route::get('/groups/{group}/activity', [ActivityLogController::class, 'index']);
    });
});
