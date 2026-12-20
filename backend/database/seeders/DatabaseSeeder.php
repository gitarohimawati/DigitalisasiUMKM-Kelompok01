<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Akun contoh untuk pengembangan (ganti sebelum dipakai mitra sungguhan)
        User::updateOrCreate(
            ['email' => 'penjual@bolabola.test'],
            [
                'name' => 'Penjual Bola-Bola Ayam',
                'password' => 'password123',
                'role' => 'penjual',
            ]
        );
    }
}
