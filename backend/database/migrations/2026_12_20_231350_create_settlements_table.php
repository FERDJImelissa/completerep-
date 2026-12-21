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
        Schema::create('settlements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')
                ->constrained('groups')
                ->cascadeOnDelete();
            $table->foreignId('from_user_id')
                ->constrained('users')
                ->restrictOnDelete();
            $table->foreignId('to_user_id')
                ->constrained('users')
                ->restrictOnDelete();
            $table->decimal('amount', 15, 2);
            $table->char('currency', 3)->default('DZD');
            $table->decimal('exchange_rate', 12, 6)->default(1.000000);
            $table->decimal('amount_dzd', 15, 2);
            $table->string('payment_method', 24)->nullable();
            $table->string('status', 16)->default('pending');
            $table->string('note', 500)->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();

            $table->index(['group_id', 'status']);
            $table->index(['group_id', 'from_user_id', 'to_user_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('settlements');
    }
};
