# Aplikasi Pencatatan Penjualan & Sisa Produk Harian - UMKM Bola-Bola Ayam

**Mata Kuliah:** Digitalisasi UMKM (IF00131)
**Kelas / Kelompok:** IF-22A / Kelompok 1
**Dosen Pengampu:** Taufik Rahmat Kurniawan, S.Kom., M.T.
**Institusi:** Program Studi Teknik Informatika, Fakultas Sains dan Teknologi, Universitas Muhammadiyah Bandung
**Semester:** Ganjil 2026/2027

## Anggota Tim

| No  | Nama                 | NIM       | Peran                                     |
| --- | -------------------- | --------- | ----------------------------------------- |
| 1   | Gita Rohimawati      | 230102052 | Ketua, Setup Server & Database, Pengujian |
| 2   | Aulia Marwah Kandari | 230102027 | Backend (Login, Stok, Penjualan, Laporan) |
| 3   | Desti Novianty       | 230102035 | Ekspor & Backup, Dokumentasi              |

## Deskripsi Singkat

**Bola-Bola Ayam** adalah UMKM kuliner dengan outlet di sekitar Kampus 2 UIN Bandung dan pabrik di Ujung Berung, Bandung. Saat ini penjualan sebanyak 1.000-1.600 pcs per hari dihitung manual, lalu data terjual dan sisa produk dilaporkan ke pabrik lewat tautan setelah operasional selesai. Cara ini rawan selisih stok dan menambah pekerjaan di akhir hari.

Proyek ini membangun **aplikasi web progresif (PWA)** untuk mencatat penjualan per transaksi, menghitung selisih stok otomatis, dan mengirim laporan harian ke pabrik lewat satu alur di aplikasi. Aplikasi tetap dapat mencatat saat internet terputus dan menyinkronkan data ketika kembali online.

**Rumus selisih stok:** `(stok awal - terjual - rusak) - sisa fisik`, dengan status "Sesuai" atau "Perlu dicek".

## Tujuan Proyek

1. Mencatat penjualan dan stok secara digital, dengan pencocokan stok otomatis.
2. Mempersingkat pelaporan harian dari tautan manual menjadi satu alur di aplikasi (target ≤ 3 menit).
3. Menyediakan riwayat dan rekap yang aman bila HP hilang atau rusak.

## Fitur Utama

| Kode | Fitur                                                           | Prioritas |
| ---- | --------------------------------------------------------------- | --------- |
| F-01 | Login dan hak akses per peran (penjual, pemilik/pabrik)         | Must      |
| F-02 | Catat stok awal dari pabrik                                     | Must      |
| F-03 | Catat penjualan (+5/+10/+25/+50, tunai/QRIS) dan batalkan input | Must      |
| F-04 | Catat sisa dan produk rusak, hitung selisih stok otomatis       | Must      |
| F-05 | Kirim laporan harian dengan layar konfirmasi                    | Must      |
| F-06 | Dashboard KPI, grafik tren, riwayat dan rekap per tanggal       | Should    |
| F-07 | Ekspor laporan Excel/PDF dan backup data harian                 | Should    |
| F-08 | Pengingat pengisian laporan harian                              | Could     |

## Teknologi

| Bagian        | Teknologi                                                  |
| ------------- | ---------------------------------------------------------- |
| Antarmuka     | PWA (HTML, CSS, JavaScript), Service Worker, IndexedDB     |
| Backend & API | PHP Laravel (REST API), Laravel Sanctum                    |
| Basis data    | MySQL / MariaDB                                            |
| Dashboard     | Web responsif dengan Chart.js                              |
| Desain        | Figma                                                      |
| Hosting       | Shared hosting (PHP + MySQL) atau VPS kampus, dengan HTTPS |

## Struktur Repositori

```
DigitalisasiUMKM-Kelompok01/
├── backend/    # REST API Laravel
├── frontend/   # Aplikasi PWA
├── docs/       # Proposal dan dokumentasi proyek
└── README.md
```

## Cara Menjalankan Backend

Prasyarat: PHP 8.2+, Composer, dan MySQL/MariaDB.

```bash
git clone https://github.com/gitarohimawati/DigitalisasiUMKM-Kelompok01.git
cd DigitalisasiUMKM-Kelompok01/backend

composer install
cp .env.example .env
php artisan key:generate

# Atur koneksi database di file .env, lalu:
php artisan migrate
php artisan serve
```

Backend berjalan di `http://127.0.0.1:8000`.

## Rencana Pengerjaan

| Minggu | Aktivitas                                                   |
| ------ | ----------------------------------------------------------- |
| 9      | Setup repositori, backend base, hosting, dan database       |
| 10     | Login & hak akses, stok awal, penjualan + antrean offline   |
| 11     | Sisa, rusak, selisih stok, dan kirim laporan                |
| 12     | Ekspor Excel/PDF, backup terjadwal, dashboard, uji internal |
| 13     | Uji 1 shift di outlet bersama mitra, perbaikan              |
| 14     | Laporan akhir dan dokumentasi                               |
| 15     | Finalisasi produk, video demo, artikel                      |

## Batas Proyek

Tidak dikerjakan dalam proyek ini: integrasi API QRIS/payment gateway, sensor/IoT/MQTT, sistem produksi pabrik, payroll, akuntansi lengkap, pemesanan online, aplikasi iOS native, dan multi-outlet tingkat lanjut.

## Status

Minggu 9: inisialisasi repositori dan backend base.
