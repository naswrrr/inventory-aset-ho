<?php

namespace Database\Seeders;

use App\Models\Person;
use Illuminate\Database\Seeder;

class PersonSeeder extends Seeder
{
    /**
     * Run the database seeds.
     * 
     * CATATAN PRIVASI DAN KEAMANAN DATA:
     * Dilarang membuat identitas karyawan fiktif, nama palsu, maupun NIP rekayasa.
     * Seeder ini dirancang sebagai mekanisme impor/input data karyawan resmi (PIC pemegang aset)
     * setelah daftar pegawai resmi diserahkan oleh pihak HRD/Manajemen perusahaan.
     * Menggunakan firstOrCreate berdasarkan NIP atau Email untuk mencegah duplikasi.
     */
    public function run(): void
    {
        // Data karyawan resmi (akan diisi dari data HRD/pegawai yang telah disetujui perusahaan)
        $officialEmployees = [
            // Contoh struktur data resmi:
            // [
            //     'nip' => 'HO-2026-001',
            //     'name' => 'Nama Resmi Karyawan',
            //     'department' => 'Information Technology',
            //     'email' => 'karyawan@perusahaan.co.id',
            //     'phone' => '081234567890',
            //     'is_active' => true,
            // ],
        ];

        if (empty($officialEmployees)) {
            $this->command?->line('PersonSeeder: Daftar karyawan resmi belum diisi. Seeder dilewati dengan aman untuk mencegah data fiktif.');
            return;
        }

        foreach ($officialEmployees as $emp) {
            $identifier = !empty($emp['nip'])
                ? ['nip' => $emp['nip']]
                : ['email' => $emp['email']];

            Person::firstOrCreate(
                $identifier,
                [
                    'nip' => $emp['nip'] ?? null,
                    'name' => $emp['name'],
                    'department' => $emp['department'] ?? null,
                    'email' => $emp['email'] ?? null,
                    'phone' => $emp['phone'] ?? null,
                    'is_active' => $emp['is_active'] ?? true,
                ]
            );
        }

        $this->command?->info('PersonSeeder: Data karyawan resmi berhasil diproses.');
    }
}
