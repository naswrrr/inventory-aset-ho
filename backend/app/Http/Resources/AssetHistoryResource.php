<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssetHistoryResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'action' => $this->action,
            'action_label' => $this->getActionLabel($this->action),
            'user' => $this->whenLoaded('user', fn () => $this->user ? [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
            ] : null),
            'changes' => $this->changes,
            'notes' => $this->notes,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }

    /**
     * Label deskriptif untuk jenis tindakan riwayat aset.
     */
    protected function getActionLabel(string $action): string
    {
        return match ($action) {
            'created' => 'Pendaftaran Aset',
            'updated' => 'Pembaruan Informasi',
            'relocated' => 'Relokasi Aset',
            'assigned' => 'Penyerahan ke PIC',
            'unassigned' => 'Penarikan dari PIC',
            'status_changed' => 'Perubahan Status',
            'photo_added' => 'Penambahan Foto',
            'photo_deleted' => 'Penghapusan Foto',
            'photo_primary_changed' => 'Perubahan Foto Utama',
            'deleted' => 'Penghapusan Aset (Soft Delete)',
            'restored' => 'Pemulihan Aset',
            default => ucfirst(str_replace('_', ' ', $action)),
        };
    }
}
