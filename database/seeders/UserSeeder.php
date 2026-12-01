<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $name = config('admin.name', 'Administrator IT');
        $email = config('admin.email');
        $password = config('admin.password');

        if (empty($email) || empty($password)) {
            throw new RuntimeException(
                'Gagal menjalankan UserSeeder: Konfigurasi ADMIN_EMAIL dan ADMIN_PASSWORD belum diisi di environment (.env). Silakan atur kredensial terlebih dahulu sebelum menjalankan seeder.'
            );
        }

        $user = User::firstOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => Hash::make($password),
                'is_active' => true,
            ]
        );

        if ($user->wasRecentlyCreated) {
            $this->command?->info("Akun Admin IT [{$user->email}] berhasil dibuat.");
        } else {
            $this->command?->line("Akun Admin IT [{$user->email}] sudah ada, melewati pembuatan.");
        }
    }
}
