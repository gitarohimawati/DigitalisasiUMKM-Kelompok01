<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Penjualan;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PenjualanController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $tanggal = now('Asia/Jakarta')->toDateString();

        $ringkasan = Penjualan::ringkasanHarian($user->id, $tanggal);

        $daftar = Penjualan::query()
            ->where('user_id', $user->id)
            ->padaTanggal($tanggal)
            ->orderByDesc('id')
            ->get([
                'id',
                'tanggal',
                'jumlah',
                'metode_bayar',
                'client_uuid',
                'dibatalkan_at',
                'created_at',
            ]);

        return response()->json([
            ...$ringkasan,
            'data' => $daftar,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'jumlah' => ['required', 'integer', 'min:1', 'max:10000'],
            'metode_bayar' => ['required', 'in:tunai,qris'],
            'client_uuid' => ['nullable', 'string', 'max:64'],
        ], [
            'jumlah.required' => 'Jumlah terjual wajib diisi.',
            'jumlah.integer' => 'Jumlah harus berupa angka bulat.',
            'jumlah.min' => 'Jumlah minimal 1 pcs.',
            'jumlah.max' => 'Jumlah maksimal 10.000 pcs per transaksi.',
            'metode_bayar.required' => 'Metode bayar wajib dipilih.',
            'metode_bayar.in' => 'Metode bayar hanya boleh tunai atau qris.',
        ]);

        $user = $request->user();
        $clientUuid = $validated['client_uuid'] ?? null;

        if ($clientUuid !== null && $clientUuid !== '') {
            $existing = Penjualan::where('client_uuid', $clientUuid)->first();

            if ($existing) {
                if ($existing->user_id !== $user->id) {
                    return response()->json([
                        'message' => 'ID transaksi sudah digunakan.',
                    ], 422);
                }

                return response()->json([
                    'message' => 'Data penjualan sudah tersimpan sebelumnya.',
                    'duplikat' => true,
                    'data' => $existing,
                    'ringkasan' => Penjualan::ringkasanHarian($user->id, $existing->tanggal->format('Y-m-d')),
                ], 200);
            }
        } else {
            $clientUuid = null;
        }

        $tanggal = now('Asia/Jakarta')->toDateString();

        try {
            $penjualan = Penjualan::create([
                'user_id' => $user->id,
                'tanggal' => $tanggal,
                'jumlah' => $validated['jumlah'],
                'metode_bayar' => $validated['metode_bayar'],
                'client_uuid' => $clientUuid,
            ]);
        } catch (UniqueConstraintViolationException) {
            $existing = Penjualan::where('client_uuid', $clientUuid)->firstOrFail();

            if ($existing->user_id !== $user->id) {
                return response()->json([
                    'message' => 'ID transaksi sudah digunakan.',
                ], 422);
            }

            return response()->json([
                'message' => 'Data penjualan sudah tersimpan sebelumnya.',
                'duplikat' => true,
                'data' => $existing,
                'ringkasan' => Penjualan::ringkasanHarian($user->id, $existing->tanggal->format('Y-m-d')),
            ], 200);
        }

        return response()->json([
            'message' => 'Penjualan berhasil disimpan ke database.',
            'duplikat' => false,
            'data' => $penjualan,
            'ringkasan' => Penjualan::ringkasanHarian($user->id, $tanggal),
        ], 201);
    }
}
