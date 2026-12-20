<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Penjualan extends Model
{
    protected $table = 'penjualans';

    public const HARGA_PER_PCS = 60;

    protected $fillable = [
        'user_id',
        'tanggal',
        'jumlah',
        'metode_bayar',
        'client_uuid',
        'dibatalkan_at',
    ];

    protected function casts(): array
    {
        return [
            'tanggal' => 'date:Y-m-d',
            'jumlah' => 'integer',
            'dibatalkan_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function scopeAktif(Builder $query): Builder
    {
        return $query->whereNull('dibatalkan_at');
    }

    public function scopePadaTanggal(Builder $query, ?string $tanggal = null): Builder
    {
        $target = $tanggal ?? now('Asia/Jakarta')->toDateString();

        return $query->whereDate('tanggal', $target);
    }

    /**
     * Hitung ringkasan penjualan aktif pada tanggal tertentu (WIB).
     */
    public static function ringkasanHarian(int $userId, ?string $tanggal = null): array
    {
        $target = $tanggal ?? now('Asia/Jakarta')->toDateString();

        $totalTerjual = (int) static::query()
            ->where('user_id', $userId)
            ->padaTanggal($target)
            ->aktif()
            ->sum('jumlah');

        $totalTunai = (int) static::query()
            ->where('user_id', $userId)
            ->padaTanggal($target)
            ->aktif()
            ->where('metode_bayar', 'tunai')
            ->sum('jumlah');

        $totalQris = (int) static::query()
            ->where('user_id', $userId)
            ->padaTanggal($target)
            ->aktif()
            ->where('metode_bayar', 'qris')
            ->sum('jumlah');

        $jumlahTransaksi = (int) static::query()
            ->where('user_id', $userId)
            ->padaTanggal($target)
            ->aktif()
            ->count();

        return [
            'tanggal' => $target,
            'total_terjual' => $totalTerjual,
            'total_tunai' => $totalTunai,
            'total_qris' => $totalQris,
            'jumlah_transaksi' => $jumlahTransaksi,
            'estimasi_pendapatan' => $totalTerjual * self::HARGA_PER_PCS,
            'harga_per_pcs' => self::HARGA_PER_PCS,
        ];
    }
}
