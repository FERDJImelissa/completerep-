<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Foreign keys to enforce across the 8 relational tables.
     * Each entry: [table, column, referencedTable, referencedColumn, onDelete]
     */
    private array $foreignKeys = [
        ['groups', 'created_by', 'users', 'id', 'set null'],
        ['group_members', 'group_id', 'groups', 'id', 'cascade'],
        ['group_members', 'user_id', 'users', 'id', 'restrict'],
        ['group_invitations', 'group_id', 'groups', 'id', 'cascade'],
        ['group_invitations', 'invited_by', 'users', 'id', 'set null'],
        ['group_invitations', 'accepted_by', 'users', 'id', 'set null'],
        ['activity_logs', 'group_id', 'groups', 'id', 'cascade'],
        ['activity_logs', 'actor_id', 'users', 'id', 'set null'],
        ['expenses', 'group_id', 'groups', 'id', 'cascade'],
        ['expenses', 'created_by', 'users', 'id', 'set null'],
        ['expense_payers', 'expense_id', 'expenses', 'id', 'cascade'],
        ['expense_payers', 'user_id', 'users', 'id', 'restrict'],
        ['expense_shares', 'expense_id', 'expenses', 'id', 'cascade'],
        ['expense_shares', 'user_id', 'users', 'id', 'restrict'],
        ['settlements', 'group_id', 'groups', 'id', 'cascade'],
        ['settlements', 'from_user_id', 'users', 'id', 'restrict'],
        ['settlements', 'to_user_id', 'users', 'id', 'restrict'],
    ];

    public function up(): void
    {
        // 1. Delete ONLY rows that have been verified as archived in orphan_archives.
        // Delete child financial rows before parent orphan expenses.
        if (Schema::hasTable('orphan_archives')) {
            $tablesInDeleteOrder = [
                'expense_payers',
                'expense_shares',
                'expenses',
                'settlements',
                'activity_logs',
                'group_invitations',
                'group_members',
            ];

            foreach ($tablesInDeleteOrder as $table) {
                $archivedIds = DB::table('orphan_archives')
                    ->where('source_table', $table)
                    ->pluck('original_id')
                    ->all();

                if ($archivedIds !== []) {
                    DB::table($table)->whereIn('id', $archivedIds)->delete();
                }
            }
        }

        // 2. Add missing foreign keys on MySQL / MariaDB idempotently.
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            return;
        }

        $databaseName = DB::getDatabaseName();

        foreach ($this->foreignKeys as [$table, $column, $refTable, $refColumn, $onDelete]) {
            $exists = DB::table('information_schema.KEY_COLUMN_USAGE')
                ->where('CONSTRAINT_SCHEMA', $databaseName)
                ->where('TABLE_NAME', $table)
                ->where('COLUMN_NAME', $column)
                ->whereNotNull('REFERENCED_TABLE_NAME')
                ->exists();

            if ($exists) {
                continue;
            }

            Schema::table($table, function (Blueprint $blueprint) use ($column, $refTable, $refColumn, $onDelete) {
                $fk = $blueprint->foreign($column)->references($refColumn)->on($refTable);
                match ($onDelete) {
                    'cascade' => $fk->cascadeOnDelete(),
                    'restrict' => $fk->restrictOnDelete(),
                    'set null' => $fk->nullOnDelete(),
                };
            });
        }
    }

    public function down(): void
    {
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            return;
        }

        $databaseName = DB::getDatabaseName();

        foreach (array_reverse($this->foreignKeys) as [$table, $column]) {
            $constraintName = DB::table('information_schema.KEY_COLUMN_USAGE')
                ->where('CONSTRAINT_SCHEMA', $databaseName)
                ->where('TABLE_NAME', $table)
                ->where('COLUMN_NAME', $column)
                ->whereNotNull('REFERENCED_TABLE_NAME')
                ->value('CONSTRAINT_NAME');

            if ($constraintName) {
                Schema::table($table, function (Blueprint $blueprint) use ($constraintName) {
                    $blueprint->dropForeign($constraintName);
                });
            }
        }
    }
};
