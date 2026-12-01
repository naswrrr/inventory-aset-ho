<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssetResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        // Evaluasi foto utama jika galeri photos termuat
        $primaryPhoto = null;
        if ($this->relationLoaded('photos')) {
            $primary = $this->photos->firstWhere('is_primary', true) ?? $this->photos->first();
            if ($primary) {
                $primaryPhoto = [
                    'id' => $primary->id,
                    'photo_url' => asset('storage/' . $primary->photo_path),
                    'caption' => $primary->caption,
                    'is_primary' => (bool) $primary->is_primary,
                ];
            }
        }

        return [
            'id' => $this->id,
            'asset_code' => $this->asset_code,
            'name' => $this->name,
            'status' => $this->status,
            'status_label' => $this->getStatusLabel($this->status),
            'category' => $this->whenLoaded('category', fn () => $this->category ? [
                'id' => $this->category->id,
                'code' => $this->category->code,
                'name' => $this->category->name,
            ] : null),
            'location' => $this->whenLoaded('location', fn () => $this->location ? [
                'id' => $this->location->id,
                'name' => $this->location->name,
                'building_floor' => $this->location->building_floor,
            ] : null),
            'person' => $this->whenLoaded('person', fn () => $this->person ? [
                'id' => $this->person->id,
                'nip' => $this->person->nip,
                'name' => $this->person->name,
                'department' => $this->person->department,
                'email' => $this->person->email,
                'phone' => $this->person->phone,
            ] : null),
            'specifications' => $this->specifications,
            'procurement_date' => $this->procurement_date?->format('Y-m-d'),
            'notes' => $this->notes,
            // qr_token disertakan pada level Admin IT untuk kebutuhan generate/preview dan cetak label QR fisik
            'qr_token' => $this->qr_token,
            'primary_photo' => $primaryPhoto,
            'photos_count' => $this->whenCounted('photos'),
            'photos' => $this->whenLoaded('photos', fn () => $this->photos->map(fn ($photo) => [
                'id' => $photo->id,
                'photo_url' => asset('storage/' . $photo->photo_path),
                'caption' => $photo->caption,
                'is_primary' => (bool) $photo->is_primary,
                'created_at' => $photo->created_at?->toIso8601String(),
            ])),
            'recent_histories' => $this->whenLoaded('histories', fn () => AssetHistoryResource::collection($this->histories)),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    /**
     * Label deskriptif untuk status kondisi aset.
     */
    protected function getStatusLabel(string $status): string
    {
        return match ($status) {
            'baik' => 'Baik',
            'rusak_ringan' => 'Rusak Ringan',
            'rusak_berat' => 'Rusak Berat',
            'maintenance' => 'Dalam Pemeliharaan / Perbaikan',
            'disimpan' => 'Disimpan di Gudang',
            default => ucfirst(str_replace('_', ' ', $status)),
        };
    }
}
