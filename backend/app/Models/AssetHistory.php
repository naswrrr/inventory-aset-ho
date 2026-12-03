<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AssetHistory extends Model
{
    use HasFactory;

    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'asset_histories';

    /**
     * Kolom updated_at dinonaktifkan karena tabel bersifat append-only.
     * Kolom created_at tetap otomatis terisi saat model dibuat.
     */
    const UPDATED_AT = null;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'asset_id',
        'user_id',
        'action',
        'changes',
        'notes',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'changes' => 'array',
        ];
    }

    /**
     * The "booted" method of the model.
     * Mencegah modifikasi (update) dan penghapusan (delete) riwayat melalui instance Eloquent.
     * Catatan: Perlindungan ini mencakup operasi pada lapisan Eloquent model.
     * Operasi raw query (DB::table) di luar model tetap perlu dijaga melalui policy/role aplikasi.
     */
    protected static function booted(): void
    {
        static::updating(function (AssetHistory $history) {
            throw new \LogicException('Asset history is append-only and cannot be updated.');
        });

        static::deleting(function (AssetHistory $history) {
            throw new \LogicException('Asset history is append-only and cannot be deleted.');
        });
    }

    /**
     * Relasi ke Aset terkait.
     */
    public function asset(): BelongsTo
    {
        return $this->belongsTo(Asset::class);
    }

    /**
     * Relasi ke Admin IT pencatat perubahan.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
