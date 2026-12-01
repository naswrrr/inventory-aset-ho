<?php

namespace Database\Seeders;

use App\Models\Location;
use Illuminate\Database\Seeder;

class LocationSeeder extends Seeder
{
    /**
     * Run the database seeds.
     * 
     * CATATAN INTEGRITAS BISNIS:
     * Sesuai ketentuan, Seeder lokasi tidak mengarang nama gedung, lantai, atau alamat fiktif.
     * Data lokasi di bawah ini merupakan template struktur area Head Office (HO)
     * yang siap diisi sesuai daftar denah/ruangan resmi perusahaan yang telah disetujui.
     * Menggunakan firstOrCreate berdasarkan kombinasi (name, building_floor) agar aman dan idempotent.
     */
    public function run(): void
    {
        // Daftar referensi lokasi resmi HO (siap diisi setelah denah/ruangan resmi disetujui)
        $locations = [
            // Contoh struktur yang dapat diaktifkan setelah konfirmasi:
            // [
            //     'name' => 'Ruang Server IT',
            //     'building_floor' => 'Lantai 1',
            //     'description' => 'Data center, rak server, dan perangkat jaringan utama',
            // ],
        ];

        if (empty($locations)) {
            $this->command?->line('LocationSeeder: Daftar lokasi resmi belum dikonfigurasi. Seeder dilewati dengan aman tanpa data fiktif.');
            return;
        }

        foreach ($locations as $loc) {
            Location::firstOrCreate(
                [
                    'name' => $loc['name'],
                    'building_floor' => $loc['building_floor'],
                ],
                [
                    'description' => $loc['description'] ?? null,
                ]
            );
        }

        $this->command?->info('LocationSeeder: Data lokasi aset resmi berhasil diproses.');
    }
}
