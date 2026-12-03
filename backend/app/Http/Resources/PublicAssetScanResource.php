<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PublicAssetScanResource extends JsonResource
{
    /**
     * Daftar kunci spesifikasi yang diizinkan untuk konsumsi publik (Allowlist).
     * Sesuai ketentuan Tahap 4B, atribut sensitif seperti serial_number DILARANG ditampilkan ke publik.
     *
     * @var array<int, string>
     */
    protected const ALLOWED_SPECIFICATION_KEYS = [
        'processor',
        'operating_system',
        'ram',
        'storage',
        'graphics',
        'display',
        'performance',
        'color',
        'brand',
        'model',
        'dimensions',
        'power_consumption',
        'connectivity',
        'material',
    ];

    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        // 1. Filter spesifikasi publik dengan pendekatan allowlist ketat
        $publicSpecs = null;
        if (is_array($this->specifications)) {
            $filtered = [];
            foreach (self::ALLOWED_SPECIFICATION_KEYS as $key) {
                if (array_key_exists($key, $this->specifications) && !is_null($this->specifications[$key])) {
                    $filtered[$key] = $this->specifications[$key];
                }
            }
            $publicSpecs = !empty($filtered) ? $filtered : null;
        }

        // 2. Evaluasi foto utama dan daftar foto menggunakan URL publik
        $primaryPhotoUrl = null;
        $photosList = [];

        if ($this->relationLoaded('photos')) {
            $primary = $this->photos->firstWhere('is_primary', true) ?? $this->photos->first();
            if ($primary) {
                $primaryPhotoUrl = asset('storage/' . $primary->photo_path);
            }

            $photosList = $this->photos->map(fn ($photo) => [
                'photo_url' => asset('storage/' . $photo->photo_path),
                'caption' => $photo->caption,
                'is_primary' => (bool) $photo->is_primary,
            ])->values()->all();
        }

        return [
            'asset_code' => $this->asset_code,
            'name' => $this->name,
            'status' => $this->status,
            'status_label' => $this->getStatusLabel($this->status),
            'category' => $this->whenLoaded('category', fn () => $this->category ? [
                'name' => $this->category->name,
            ] : null),
            'location' => $this->whenLoaded('location', fn () => $this->location ? [
                'name' => $this->location->name,
                'building_floor' => $this->location->building_floor,
            ] : null),
            'assigned_to' => $this->whenLoaded('person', fn () => $this->person ? [
                'name' => $this->person->name,
                'department' => $this->person->department,
            ] : null),
            'public_specifications' => $publicSpecs,
            'primary_photo_url' => $primaryPhotoUrl,
            'photos' => $photosList,
        ];
    }

    /**
     * Label deskriptif untuk status kondisi fisik aset.
     */
    protected function getStatusLabel(string $status): string
    {
        return match ($status) {
            'baik' => 'Kondisi Baik',
            'rusak_ringan' => 'Rusak Ringan',
            'rusak_berat' => 'Rusak Berat',
            'maintenance' => 'Dalam Pemeliharaan / Perbaikan',
            'disimpan' => 'Disimpan di Gudang',
            default => ucfirst(str_replace('_', ' ', $status)),
        };
    }
}
