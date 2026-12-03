<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Asset extends Model
{
    use HasFactory, SoftDeletes;

    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'assets';

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'asset_code',
        'name',
        'category_id',
        'location_id',
        'person_id',
        'status',
        'specifications',
        'procurement_date',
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
            'specifications' => 'array',
            'procurement_date' => 'date',
        ];
    }

    /**
     * The "booted" method of the model.
     * Membuat UUID qr_token otomatis saat aset baru dibuat jika belum terisi.
     */
    protected static function booted(): void
    {
        static::creating(function (Asset $asset) {
            if (empty($asset->qr_token)) {
                $asset->qr_token = (string) Str::uuid();
            }
        });
    }

    /**
     * Relasi ke Kategori Aset.
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * Relasi ke Penanggung Jawab / PIC Aset.
     */
    public function person(): BelongsTo
    {
        return $this->belongsTo(Person::class);
    }

    /**
     * Relasi ke Lokasi Penempatan Aset.
     */
    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    /**
     * Relasi ke Galeri Foto Aset.
     */
    public function photos(): HasMany
    {
        return $this->hasMany(AssetPhoto::class);
    }

    public function assetPhotos(): HasMany
    {
        return $this->hasMany(AssetPhoto::class);
    }

    /**
     * Relasi ke Riwayat Perubahan / Mutasi Aset.
     */
    public function histories(): HasMany
    {
        return $this->hasMany(AssetHistory::class);
    }

    public function assetHistories(): HasMany
    {
        return $this->hasMany(AssetHistory::class);
    }
}
