<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ScanHistory extends Model
{
    use HasFactory;

    protected $table = 'scan_histories';

    const UPDATED_AT = null;

    protected $fillable = [
        'asset_id',
        'user_id',
        'scanned_at',
    ];

    protected function casts(): array
    {
        return [
            'scanned_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    /**
     * Relasi ke Aset yang dipindai.
     */
    public function asset(): BelongsTo
    {
        return $this->belongsTo(Asset::class);
    }

    /**
     * Relasi ke Admin IT yang melakukan pemindaian.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
