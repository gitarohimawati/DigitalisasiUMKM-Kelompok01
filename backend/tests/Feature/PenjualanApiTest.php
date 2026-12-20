<?php

namespace Tests\Feature;

use App\Models\Penjualan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PenjualanApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_berhasil_dan_mengembalikan_token(): void
    {
        User::create([
            'name' => 'Penjual Uji',
            'email' => 'penjual@bolabola.test',
            'password' => 'password123',
            'role' => 'penjual',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'penjual@bolabola.test',
            'password' => 'password123',
        ]);

        $response->assertOk()
            ->assertJsonStructure(['message', 'token', 'user' => ['id', 'name', 'email', 'role']])
            ->assertJsonPath('user.role', 'penjual');
    }

    public function test_login_salah_mengembalikan_401(): void
    {
        User::create([
            'name' => 'Penjual Uji',
            'email' => 'penjual@bolabola.test',
            'password' => 'password123',
            'role' => 'penjual',
        ]);

        $this->postJson('/api/login', [
            'email' => 'penjual@bolabola.test',
            'password' => 'salah',
        ])->assertStatus(401);
    }

    public function test_endpoint_penjualan_butuh_login_dan_peran_penjual(): void
    {
        $this->getJson('/api/penjualan')->assertStatus(401);
        $this->postJson('/api/penjualan', [
            'jumlah' => 10,
            'metode_bayar' => 'tunai',
        ])->assertStatus(401);

        $pemilik = User::create([
            'name' => 'Pemilik Uji',
            'email' => 'pemilik@bolabola.test',
            'password' => 'password123',
            'role' => 'pemilik',
        ]);

        $token = $pemilik->createToken('test')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/penjualan')
            ->assertStatus(403);
    }

    public function test_simpan_penjualan_validasi_idempoten_dan_ringkasan(): void
    {
        $penjual = User::create([
            'name' => 'Penjual Uji',
            'email' => 'penjual@bolabola.test',
            'password' => 'password123',
            'role' => 'penjual',
        ]);

        $token = $penjual->createToken('test')->plainTextToken;

        // Validasi 422
        $this->withToken($token)
            ->postJson('/api/penjualan', [
                'jumlah' => 0,
                'metode_bayar' => 'kartu',
            ])->assertStatus(422);

        // Simpan pertama (201)
        $uuid = '11111111-1111-4111-8111-111111111111';
        $this->withToken($token)
            ->postJson('/api/penjualan', [
                'jumlah' => 25,
                'metode_bayar' => 'tunai',
                'client_uuid' => $uuid,
            ])
            ->assertStatus(201)
            ->assertJsonPath('duplikat', false)
            ->assertJsonPath('data.jumlah', 25)
            ->assertJsonPath('ringkasan.total_terjual', 25)
            ->assertJsonPath('ringkasan.estimasi_pendapatan', 25 * 60);

        // Kirim ulang UUID sama (idempoten, 200, tidak duplikat)
        $this->withToken($token)
            ->postJson('/api/penjualan', [
                'jumlah' => 25,
                'metode_bayar' => 'tunai',
                'client_uuid' => $uuid,
            ])
            ->assertOk()
            ->assertJsonPath('duplikat', true)
            ->assertJsonPath('ringkasan.total_terjual', 25);

        $this->assertSame(1, Penjualan::count());

        // Simpan kedua (QRIS)
        $this->withToken($token)
            ->postJson('/api/penjualan', [
                'jumlah' => 10,
                'metode_bayar' => 'qris',
            ])
            ->assertStatus(201)
            ->assertJsonPath('ringkasan.total_terjual', 35)
            ->assertJsonPath('ringkasan.estimasi_pendapatan', 35 * 60);

        // Cek GET /api/penjualan
        $this->withToken($token)
            ->getJson('/api/penjualan')
            ->assertOk()
            ->assertJsonPath('total_terjual', 35)
            ->assertJsonPath('total_tunai', 25)
            ->assertJsonPath('total_qris', 10)
            ->assertJsonPath('jumlah_transaksi', 2)
            ->assertJsonPath('estimasi_pendapatan', 2100)
            ->assertJsonCount(2, 'data');
    }
}
