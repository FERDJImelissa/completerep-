<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @var array<int, string>
     */
    private array $tables = [
        'users',
        'password_reset_tokens',
        'sessions',
        'cache',
        'cache_locks',
        'jobs',
        'job_batches',
        'failed_jobs',
        'personal_access_tokens',
        'groups',
        'group_members',
        'group_invitations',
        'activity_logs',
        'expenses',
        'expense_payers',
        'expense_shares',
        'settlements',
        'notifications',
        'migrations',
    ];

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            return;
        }

        foreach ($this->tables as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            $status = DB::selectOne("SHOW TABLE STATUS WHERE Name = ?", [$table]);
            if ($status && strtoupper((string) $status->Engine) !== 'INNODB') {
                DB::statement("ALTER TABLE `{$table}` ENGINE = InnoDB");
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            return;
        }

        foreach ($this->tables as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            $status = DB::selectOne("SHOW TABLE STATUS WHERE Name = ?", [$table]);
            if ($status && strtoupper((string) $status->Engine) !== 'MYISAM') {
                DB::statement("ALTER TABLE `{$table}` ENGINE = MyISAM");
            }
        }
    }
};
