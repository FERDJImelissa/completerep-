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
        Schema::create('expenses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')
                ->constrained('groups')
                ->cascadeOnDelete();
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('category', 32)->default('Autre');
            $table->decimal('amount', 15, 2);
            $table->char('currency', 3)->default('DZD');
            $table->decimal('exchange_rate', 12, 6)->default(1.000000);
            $table->decimal('amount_dzd', 15, 2);
            $table->string('split_type', 16)->default('equal');
            $table->date('expense_date');
            $table->string('receipt_path', 500)->nullable();
            $table->timestamps();

            $table->index(['group_id', 'expense_date']);
            $table->index(['group_id', 'category']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('expenses');
    }
};
