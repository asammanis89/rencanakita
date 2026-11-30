# RencanaKita — Panduan Pengguna

> **Demo portofolio independen.** RencanaKita bukan sistem resmi dan tidak terhubung ke sistem pemerintah mana pun. "Kabupaten
> Contoh", lambangnya, perangkat daerah, program, kegiatan, dan **semua angka rupiah adalah simulasi**, bukan APBD.

## Akun demo
Kata sandi semua akun: `Demo12345`. Di halaman **Masuk petugas**, klik tombol akun lalu tekan **Masuk**.

| Akun | Peran | Yang bisa dilakukan |
|---|---|---|
| `admin@rencanakita-demo.test` | Administrator | semua fitur, unit, akun, log, Tampilan Situs, pulihkan data demo |
| `perencana@rencanakita-demo.test` | Perencana (Bappeda) | program, kegiatan, indikator, verifikasi laporan, simulasi anggaran |
| `opd@rencanakita-demo.test` | Staf Dinas Pekerjaan Umum | mengisi dan mengajukan laporan triwulan kegiatan unitnya |
| `opd.dinkes@rencanakita-demo.test` | Staf Dinas Kesehatan | sama, untuk kegiatan Dinas Kesehatan |
| `pimpinan@rencanakita-demo.test` | Pimpinan | membaca dasbor, linimasa, laporan, rekap |

## Beranda (tanpa masuk)
Beranda menampilkan ringkasan tahun berjalan: jumlah program dan kegiatan, pagu simulasi, progres fisik yang sudah diverifikasi, program
per perangkat daerah, peta 12 kecamatan fiktif (klik kecamatan untuk melihat angkanya), linimasa empat triwulan, dan arti lambang
Kabupaten Contoh. Kolom cari menyaring kartu program.

## Staf perangkat daerah: melaporkan progres
1. Buka **Program & Kegiatan** atau **Laporan Triwulan**, lalu pilih kegiatan unit Anda.
2. Di bagian **Laporan per triwulan**, pilih triwulan yang sedang berjalan.
3. Isi progres fisik kumulatif (%), realisasi kumulatif (Rp, simulasi), capaian tiap indikator, uraian pelaksanaan, dan kendala.
   Angka tidak boleh turun dari triwulan yang sudah diverifikasi, dan realisasi tidak boleh melebihi pagu.
4. **Simpan draf**, unggah bukti (PDF/JPG/PNG, maksimal 2 MB, paling banyak 3 berkas), lalu **Ajukan ke Bappeda**.
5. Kalau laporan **Dikembalikan**, catatan Bappeda tampil di atas formulir. Perbaiki lalu ajukan lagi.

## Perencana Bappeda: memverifikasi
- **Laporan Triwulan** membuka antrean berstatus *Diajukan*. Klik **Periksa**.
- Di halaman kegiatan, baca angka, uraian, dan bukti. Pilih **Verifikasi**, atau **Kembalikan dengan catatan** (minimal 10 karakter).
- Hanya laporan terverifikasi yang mengubah progres di dasbor, beranda, rekap, dan linimasa.
- **Program & Kegiatan**: tambah program dan kegiatan (kode `P.09`, `P.09.01`), lalu tambah indikator dari halaman kegiatan.

## Dasbor, linimasa, rekap
- **Dasbor**: realisasi dan progres (tertimbang pagu), kegiatan terlambat, laporan yang menunggu, grafik per perangkat daerah.
- **Linimasa**: setiap batang adalah satu kegiatan; isian batang = progres terverifikasi; garis emas = hari ini. Saring per perangkat daerah.
- **Rekap & Ekspor**: kelompokkan per program, perangkat daerah, atau kecamatan; **Ekspor Excel** berisi lembar rekap dan daftar kegiatan.

## Simulasi anggaran
Pilih skenario atau mulai dari pagu dasar, geser persentase per program (−50% sampai +50%), dan lihat dampaknya per perangkat daerah.
Perencana dan admin dapat **Simpan skenario**. Simulasi tidak pernah mengubah pagu kegiatan.

## Tampilan
Tombol bulan/matahari mengganti tema terang dan gelap. Scroll terasa halus dan elemen muncul bertahap; semua animasi mati bila perangkat
diatur untuk mengurangi gerakan. Di HP, menu ada di tombol ☰ (garis tiga) pada bilah atas.
