<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('locale', 10)->default('fr')->after('email');
            $table->char('default_currency', 3)->default('DZD')->after('locale');
            $table->boolean('email_notifications_enabled')->default(true)->after('default_currency');
            $table->boolean('in_app_notifications_enabled')->default(true)->after('email_notifications_enabled');
            $table->timestamp('password_changed_at')->nullable()->after('password');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'locale',
                'default_currency',
                'email_notifications_enabled',
                'in_app_notifications_enabled',
                'password_changed_at',
            ]);
        });
    }
};
