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

        return $query->where('tanggal', $target);
    }

    /**
     * Hitung ringkasan penjualan aktif pada tanggal tertentu (WIB) dalam 1 query.
     */
    public static function ringkasanHarian(int $userId, ?string $tanggal = null): array
    {
        $target = $tanggal ?? now('Asia/Jakarta')->toDateString();

        $agg = static::query()
            ->where('user_id', $userId)
            ->padaTanggal($target)
            ->aktif()
            ->selectRaw("
                COALESCE(SUM(jumlah), 0) AS total_terjual,
                COALESCE(SUM(CASE WHEN metode_bayar = 'tunai' THEN jumlah ELSE 0 END), 0) AS total_tunai,
                COALESCE(SUM(CASE WHEN metode_bayar = 'qris' THEN jumlah ELSE 0 END), 0) AS total_qris,
                COUNT(*) AS jumlah_transaksi
            ")
            ->first();

        $totalTerjual = (int) ($agg->total_terjual ?? 0);

        return [
            'tanggal' => $target,
            'total_terjual' => $totalTerjual,
            'total_tunai' => (int) ($agg->total_tunai ?? 0),
            'total_qris' => (int) ($agg->total_qris ?? 0),
            'jumlah_transaksi' => (int) ($agg->jumlah_transaksi ?? 0),
            'estimasi_pendapatan' => $totalTerjual * self::HARGA_PER_PCS,
            'harga_per_pcs' => self::HARGA_PER_PCS,
        ];
    }
}
