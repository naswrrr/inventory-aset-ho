<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     * Menggunakan updateOrCreate berdasarkan kolom unik 'code' agar bersifat idempotent dan anti-duplikasi.
     */
    public function run(): void
    {
        $categories = [
            [
                'code' => 'LAPTOP',
                'name' => 'Laptop & Notebook',
                'description' => 'Komputer portabel untuk operasional kerja karyawan.',
            ],
            [
                'code' => 'PC',
                'name' => 'Desktop PC & Workstation',
                'description' => 'Unit komputer desktop, mini PC, dan workstation.',
            ],
            [
                'code' => 'MONITOR',
                'name' => 'Monitor & Display',
                'description' => 'Layar monitor komputer, proyektor, dan smart display.',
            ],
            [
                'code' => 'PRINTER',
                'name' => 'Printer & Scanner',
                'description' => 'Perangkat cetak dokumen, scan, fotokopi, dan barcode printer.',
            ],
            [
                'code' => 'NETWORK',
                'name' => 'Perangkat Jaringan',
                'description' => 'Router, switch jaringan, access point WiFi, dan firewall.',
            ],
            [
                'code' => 'SERVER',
                'name' => 'Server & Storage',
                'description' => 'Server rackmount, NAS storage, dan UPS ruang server.',
            ],
            [
                'code' => 'PERIPHERAL',
                'name' => 'Periferal & Aksesori IT',
                'description' => 'Keyboard, mouse, docking station, webcam, dan UPS workstation.',
            ],
            [
                'code' => 'FURNITURE',
                'name' => 'Furnitur Kantor',
                'description' => 'Meja kerja, kursi kantor, lemari arsip, dan brankas.',
            ],
            [
                'code' => 'KENDARAAN',
                'name' => 'Kendaraan Operasional',
                'description' => 'Mobil dinas dan sepeda motor operasional kantor pusat.',
            ],
        ];

        foreach ($categories as $cat) {
            Category::updateOrCreate(
                ['code' => $cat['code']],
                [
                    'name' => $cat['name'],
                    'description' => $cat['description'],
                ]
            );
        }

        $this->command?->info('CategorySeeder: 9 kategori standar aset HO berhasil disiapkan (idempotent).');
    }
}
