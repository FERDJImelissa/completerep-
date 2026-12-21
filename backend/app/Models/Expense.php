<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Expense extends Model
{
    use HasFactory;

    public const CATEGORIES = [
        'Logement',
        'Courses',
        'Factures',
        'Loisirs',
        'Transport',
        'Maison',
        'Autre',
    ];

    public const CURRENCIES = ['DZD', 'EUR', 'USD'];

    public const SPLIT_EQUAL = 'equal';

    public const SPLIT_CUSTOM = 'custom';

    public const SPLIT_TYPES = [self::SPLIT_EQUAL, self::SPLIT_CUSTOM];

    protected $fillable = [
        'group_id',
        'created_by',
        'title',
        'description',
        'category',
        'amount',
        'currency',
        'exchange_rate',
        'amount_dzd',
        'split_type',
        'expense_date',
        'receipt_path',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'exchange_rate' => 'decimal:6',
            'amount_dzd' => 'decimal:2',
            'expense_date' => 'date:Y-m-d',
        ];
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function payers(): HasMany
    {
        return $this->hasMany(ExpensePayer::class);
    }

    public function shares(): HasMany
    {
        return $this->hasMany(ExpenseShare::class);
    }
}
