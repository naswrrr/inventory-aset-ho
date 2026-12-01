<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Location extends Model
{
    use HasFactory;

    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'locations';

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'building_floor',
        'description',
    ];

    /**
     * Relasi ke aset yang ditempatkan di lokasi ini.
     */
    public function assets(): HasMany
    {
        return $this->hasMany(Asset::class);
    }
}
