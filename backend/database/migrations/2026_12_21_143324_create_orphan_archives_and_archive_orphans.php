<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('orphan_archives')) {
            Schema::create('orphan_archives', function (Blueprint $table) {
                if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
                    $table->engine = 'InnoDB';
                }

                $table->id();
                $table->string('source_table', 64);
                $table->unsignedBigInteger('original_id');
                $table->unsignedBigInteger('group_id')->nullable();
                $table->json('payload');
                $table->timestamp('archived_at');
                $table->timestamps();

                $table->unique(['source_table', 'original_id']);
                $table->index(['group_id', 'source_table']);
            });
        }

        $now = now();

        $archiveRows = function (string $sourceTable, iterable $rows, ?callable $resolveGroupId = null) use ($now): void {
            $batch = [];
            foreach ($rows as $row) {
                $arr = (array) $row;
                $groupId = $resolveGroupId ? $resolveGroupId($arr) : ($arr['group_id'] ?? null);
                $batch[] = [
                    'source_table' => $sourceTable,
                    'original_id' => $arr['id'],
                    'group_id' => $groupId,
                    'payload' => json_encode($arr, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    'archived_at' => $now,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }

            if ($batch !== []) {
                DB::table('orphan_archives')->insertOrIgnore($batch);
            }
        };

        $validGroupIds = DB::table('groups')->select('id');
        $validUserIds = DB::table('users')->select('id');
        $validExpenseIds = DB::table('expenses')->select('id');

        // 1. Orphan group_members
        $orphanMembers = DB::table('group_members')
            ->whereNotIn('group_id', $validGroupIds)
            ->orWhereNotIn('user_id', $validUserIds)
            ->orderBy('id')
            ->get();
        $archiveRows('group_members', $orphanMembers);

        // 2. Orphan group_invitations
        $orphanInvitations = DB::table('group_invitations')
            ->whereNotIn('group_id', $validGroupIds)
            ->orderBy('id')
            ->get();
        $archiveRows('group_invitations', $orphanInvitations);

        // 3. Orphan expenses (plus map of expense_id -> group_id for child payers/shares)
        $orphanExpenses = DB::table('expenses')
            ->whereNotIn('group_id', $validGroupIds)
            ->orderBy('id')
            ->get();
        $orphanExpenseGroupMap = [];
        foreach ($orphanExpenses as $exp) {
            $orphanExpenseGroupMap[$exp->id] = $exp->group_id;
        }
        $orphanExpenseIds = array_keys($orphanExpenseGroupMap);
        $archiveRows('expenses', $orphanExpenses);

        // 4. Orphan expense_payers (children of orphan expenses + standalone orphans)
        $orphanPayers = DB::table('expense_payers')
            ->where(function ($q) use ($orphanExpenseIds, $validExpenseIds, $validUserIds) {
                if ($orphanExpenseIds !== []) {
                    $q->whereIn('expense_id', $orphanExpenseIds)
                        ->orWhereNotIn('expense_id', $validExpenseIds)
                        ->orWhereNotIn('user_id', $validUserIds);
                } else {
                    $q->whereNotIn('expense_id', $validExpenseIds)
                        ->orWhereNotIn('user_id', $validUserIds);
                }
            })
            ->orderBy('id')
            ->get();
        $archiveRows('expense_payers', $orphanPayers, fn (array $row) => $orphanExpenseGroupMap[$row['expense_id']] ?? null);

        // 5. Orphan expense_shares (children of orphan expenses + standalone orphans)
        $orphanShares = DB::table('expense_shares')
            ->where(function ($q) use ($orphanExpenseIds, $validExpenseIds, $validUserIds) {
                if ($orphanExpenseIds !== []) {
                    $q->whereIn('expense_id', $orphanExpenseIds)
                        ->orWhereNotIn('expense_id', $validExpenseIds)
                        ->orWhereNotIn('user_id', $validUserIds);
                } else {
                    $q->whereNotIn('expense_id', $validExpenseIds)
                        ->orWhereNotIn('user_id', $validUserIds);
                }
            })
            ->orderBy('id')
            ->get();
        $archiveRows('expense_shares', $orphanShares, fn (array $row) => $orphanExpenseGroupMap[$row['expense_id']] ?? null);

        // 6. Orphan settlements
        $orphanSettlements = DB::table('settlements')
            ->whereNotIn('group_id', $validGroupIds)
            ->orWhereNotIn('from_user_id', $validUserIds)
            ->orWhereNotIn('to_user_id', $validUserIds)
            ->orderBy('id')
            ->get();
        $archiveRows('settlements', $orphanSettlements);

        // 7. Orphan activity_logs
        $orphanActivities = DB::table('activity_logs')
            ->whereNotIn('group_id', $validGroupIds)
            ->orderBy('id')
            ->get();
        $archiveRows('activity_logs', $orphanActivities);
    }

    public function down(): void
    {
        Schema::dropIfExists('orphan_archives');
    }
};
