<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Read-only archive model for orphaned historical records preserved during
 * MySQL InnoDB & foreign-key integrity remediation.
 *
 * Intentionally NOT exposed through any user-facing API endpoint.
 */
class OrphanArchive extends Model
{
    protected $table = 'orphan_archives';

    protected $fillable = [
        'source_table',
        'original_id',
        'group_id',
        'payload',
        'archived_at',
    ];

    protected function casts(): array
    {
        return [
            'original_id' => 'integer',
            'group_id' => 'integer',
            'payload' => 'array',
            'archived_at' => 'datetime',
        ];
    }
}
