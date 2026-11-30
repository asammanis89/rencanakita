# RencanaKita — Product Spec

Pemantauan program dan kegiatan daerah: indikator, target, linimasa, unit penanggung jawab, laporan progres triwulan dengan bukti,
verifikasi Bappeda, simulasi anggaran, dasbor, grafik, laporan, ekspor Excel. Demo portofolio independen, data dan anggaran simulasi.

## Peran
| Peran | Kode | Akses |
|---|---|---|
| Administrator | `admin` | semua, plus akun, unit, log aktivitas, Tampilan Situs, reset demo |
| Perencana (Bappeda) | `perencana` | program, kegiatan, indikator (CRUD); verifikasi/kembalikan laporan; skenario anggaran; laporan |
| Staf perangkat daerah | `opd` | kegiatan unitnya: isi, ajukan, perbaiki laporan triwulan + bukti; lihat dasbor unitnya |
| Pimpinan | `pimpinan` | baca semua dasbor, linimasa, laporan, skenario; tidak mengubah data |

## Data
- **Unit** (perangkat daerah fiktif) · **Program** (kode `P.01`, unit, tahun, uraian) · **Kegiatan** (kode `P.01.02`, program, unit,
  lokasi, tanggal mulai/selesai, pagu **simulasi**) · **Indikator** (milik program atau kegiatan: nama, satuan, baseline, target, arah
  naik/turun) · **Laporan triwulan** (kegiatan × tahun × TW1–TW4, unik: progres fisik kumulatif %, realisasi kumulatif simulasi,
  capaian per indikator, narasi, kendala, status) · **Bukti** (≤ 3 berkas per laporan, PDF/JPG/PNG ≤ 2 MB) · **Skenario anggaran**
  (nama, penyesuaian % per program).

## Status
- Laporan: `draf → diajukan → diverifikasi` atau `diajukan → dikembalikan (catatan wajib) → diajukan`. Laporan terverifikasi terkunci.
- Kegiatan (dihitung, tidak disimpan): **belum mulai** (sebelum tanggal mulai), **berjalan**, **selesai** (progres terverifikasi 100%),
  **terlambat** (lewat tanggal selesai dan progres < 100%).

## Fitur dan kriteria terima
1. **Beranda publik (scroll story):** lambang fiktif, angka agregat (program, kegiatan, total pagu simulasi, rata-rata progres
   terverifikasi), kartu program dengan meter progres, linimasa triwulan yang dipin saat scroll, ajakan masuk. AC: tidak ada data pribadi;
   label "anggaran simulasi" pada setiap angka rupiah.
2. **Dasbor:** kartu angka, grafik realisasi vs pagu per unit, progres per program, kegiatan terlambat, laporan menunggu verifikasi.
   OPD hanya melihat unitnya.
3. **Program & kegiatan:** daftar dengan filter (unit, status, kata kunci), detail kegiatan (indikator, linimasa laporan, bukti).
   AC: kode unik (409), tanggal selesai ≥ mulai, pagu > 0; OPD tidak bisa mengubah program/kegiatan.
4. **Linimasa (Gantt):** semua kegiatan per bulan dalam satu tahun, warna menurut status, garis "hari ini".
5. **Laporan triwulan:** form progres fisik (tidak boleh turun dari laporan terverifikasi sebelumnya), realisasi (≤ pagu, tidak turun),
   nilai per indikator, narasi, kendala, unggah bukti. AC: OPD hanya kegiatan unitnya (404 lainnya); perencana tidak mengisi laporan.
6. **Verifikasi:** antrean laporan diajukan; verifikasi atau kembalikan dengan catatan; jejak status.
7. **Simulasi anggaran:** pilih skenario, geser persentase per program (−50% s.d. +50%), lihat total baru vs pagu dasar dan dampak per
   unit; simpan skenario (perencana/admin). AC: tidak pernah mengubah pagu kegiatan; ditandai "simulasi".
8. **Laporan & ekspor:** rekap per program / unit / triwulan, ekspor Excel; cetak.
9. **Admin:** akun (OPD wajib punya unit), unit, log aktivitas, Tampilan Situs, reset demo.
10. **Wajib portofolio:** tema terang/gelap, GSAP + Motion + Lenis + auto-animate (mati saat reduced motion), tombol yang tidak muat →
    "Lainnya", banner demo, lambang fiktif Kabupaten Contoh dengan halaman arti lambang.

## Akun demo (kata sandi `Demo12345`)
`admin@rencanakita-demo.test`, `perencana@rencanakita-demo.test`, `opd@rencanakita-demo.test` (Dinas Pekerjaan Umum),
`opd.dinkes@rencanakita-demo.test`, `pimpinan@rencanakita-demo.test`.
