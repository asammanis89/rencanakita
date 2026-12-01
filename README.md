<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-on-dark.svg">
  <img src="public/brand/logo.svg" alt="RencanaKita — Kabupaten Contoh" height="64">
</picture>

### Rencana daerah yang bisa dipantau, dari rencana sampai bukti

Aplikasi web pemantauan program dan kegiatan pemerintah daerah: perangkat daerah melaporkan progres triwulan beserta bukti,
Bappeda memverifikasi, dan dasbor, linimasa, serta rekap hanya memakai angka yang sudah diverifikasi.

[**Coba demo langsung →**](https://rencanakita-demo.space.fast/) &nbsp;·&nbsp; [Tentang aplikasi](https://rencanakita-demo.space.fast/tentang.html) &nbsp;·&nbsp; [Panduan pengguna](docs/USER_GUIDE.md) &nbsp;·&nbsp; [Dokumentasi teknis](#dokumentasi)

![Demo live](https://img.shields.io/badge/demo-live-0F5C57?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-0F5C57?style=flat-square&logo=typescript&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP_+_Motion_+_Lenis-0F5C57?style=flat-square&logo=greensock&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap_5.3-0F5C57?style=flat-square&logo=bootstrap&logoColor=white)
![Tes](https://img.shields.io/badge/tes-51%2F51_lulus-D9A441?style=flat-square)

<img src="docs/screenshots/01-beranda.webp" alt="Beranda RencanaKita: pita teal berornamen, lambang fiktif Kabupaten Contoh, kolom cari emas, dan kartu program unggulan" width="100%">

</div>

> **Demo portofolio independen.** Bukan sistem resmi dan tidak terhubung ke sistem pemerintah mana pun. "Kabupaten Contoh" dan
> **lambangnya fiktif** (digambar sendiri, bukan lambang daerah mana pun). Perangkat daerah, program, kegiatan, dan **semua angka rupiah
> adalah anggaran simulasi**, bukan APBD. Kode program dan kegiatan dibuat sendiri, bukan nomenklatur resmi.

## Apa ini?

Pemantauan pembangunan daerah sering berjalan lewat lembar kerja yang dikirim bolak-balik tiap triwulan. Angka fisik dan keuangan tidak
selalu sinkron, bukti kegiatan tercecer, dan keterlambatan baru ketahuan saat triwulan sudah lewat. RencanaKita menyatukan alurnya:

- Bappeda menyusun **program, kegiatan, indikator, dan pagu simulasi** per perangkat daerah dan kecamatan;
- staf perangkat daerah mengisi **laporan triwulan**: progres fisik, realisasi, capaian indikator, kendala, sampai 3 berkas bukti;
- Bappeda **memverifikasi** atau **mengembalikan dengan catatan**, dan hanya laporan terverifikasi yang dihitung;
- **dasbor, linimasa Gantt, peta kecamatan, rekap Excel, dan simulasi anggaran** membaca data yang sama.

## Alur kerjanya

<img src="docs/screenshots/00-alur.webp" alt="Alur: Bappeda menyusun, OPD melapor, Bappeda memverifikasi, dasbor dan linimasa, rekap dan simulasi" width="100%">

## Fitur andalan

### Laporan triwulan dengan jejak verifikasi
Empat triwulan dalam satu halaman kegiatan, status tiap laporan, bukti, riwayat, dan tombol verifikasi untuk Bappeda.

<img src="docs/screenshots/04-kegiatan.webp" alt="Halaman kegiatan: pilihan triwulan TW1–TW4 dengan status, laporan TW4 yang diajukan, bukti, dan riwayat" width="100%">

### Linimasa Gantt dengan garis hari ini
Setiap batang adalah satu kegiatan, isiannya progres terverifikasi; kegiatan terlambat langsung terlihat.

<img src="docs/screenshots/05-linimasa.webp" alt="Linimasa Gantt per program dengan garis hari ini" width="100%">

### Dasbor pengendalian
Realisasi dan progres tertimbang pagu, kegiatan terlambat, antrean verifikasi, dan grafik per perangkat daerah.

<img src="docs/screenshots/02-dasbor.webp" alt="Dasbor: kartu angka, grafik pagu vs realisasi per perangkat daerah, progres per program" width="100%">

## Tampilan lain

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/screenshots/09-peta.webp" alt="Peta 12 kecamatan fiktif"><br><sub><b>Peta kecamatan</b>: klik kecamatan untuk melihat kegiatan, pagu, dan progresnya.</sub></td>
    <td width="50%" valign="top"><img src="docs/screenshots/06-simulasi.webp" alt="Simulasi anggaran"><br><sub><b>Simulasi anggaran</b>: geser persentase per program, pagu kegiatan tidak berubah.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/screenshots/03-program.webp" alt="Program dan kegiatan"><br><sub><b>Program &amp; kegiatan</b>: saring per status, unit, atau program.</sub></td>
    <td width="50%" valign="top"><img src="docs/screenshots/07-dasbor-gelap.webp" alt="Tema gelap"><br><sub><b>Tema gelap</b>: satu klik di tombol bulan/matahari.</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top"><img src="docs/screenshots/08-hp.webp" alt="Beranda di HP" width="240"><br><sub><b>Di HP</b>: menu lembar dari tombol ☰, kartu program bertumpuk rapi.</sub></td>
    <td width="50%" align="center" valign="top"><img src="public/brand/lambang.svg" alt="Lambang fiktif Kabupaten Contoh" width="200"><br><sub><b>Lambang fiktif Kabupaten Contoh</b>: perisai, matahari lima sinar, bukit, sawah berundak, sungai, dan pita "Rencana Bersama, Hasil Nyata". Artinya dijelaskan di beranda.</sub></td>
  </tr>
</table>

## Fitur utama

| | |
|---|---|
| **Program & kegiatan** | kode `P.01` / `P.01.02`, perangkat daerah, kecamatan, jadwal, pagu simulasi, indikator dengan baseline dan target |
| **Laporan triwulan** | draf → diajukan → diverifikasi / dikembalikan; angka kumulatif tidak boleh turun, realisasi tidak melebihi pagu |
| **Bukti kegiatan** | PDF/JPG/PNG ≤ 2 MB, maksimal 3 per laporan, jenis file dicek dari isinya |
| **Status kegiatan otomatis** | belum mulai, berjalan, selesai, terlambat, dihitung dari jadwal dan progres terverifikasi |
| **Dasbor, linimasa, peta** | progres tertimbang pagu, Gantt dengan garis hari ini, peta 12 kecamatan fiktif |
| **Rekap & ekspor** | per program, perangkat daerah, atau kecamatan; Excel berisi rekap dan daftar kegiatan |
| **Simulasi anggaran** | skenario ±50% per program, dampak per perangkat daerah, tersimpan tanpa mengubah pagu |
| **Empat peran** | administrator, perencana Bappeda, staf perangkat daerah (hanya unitnya), pimpinan (baca saja) |
| **Animasi** | Lenis (scroll halus), GSAP (ScrollTrigger, SplitText, Flip), Motion (pegas, inView), auto-animate; mati saat "kurangi gerakan" |
| **Tampilan** | dua warna (teal + emas), tema terang/gelap, navbar melayang, panel berlabel vertikal, Tampilan Situs untuk admin |

## Coba sendiri

1. Buka **https://rencanakita-demo.space.fast/**
2. Klik **Masuk petugas**, pilih akun demo (kata sandi semua akun: `Demo12345`).

| Peran | Email | Yang bisa dicoba |
|---|---|---|
| Perencana Bappeda | `perencana@rencanakita-demo.test` | verifikasi laporan, tambah program/kegiatan/indikator, simpan skenario |
| Staf Dinas PU | `opd@rencanakita-demo.test` | isi, ajukan, dan perbaiki laporan triwulan kegiatan unitnya |
| Pimpinan | `pimpinan@rencanakita-demo.test` | dasbor, linimasa, rekap (baca saja) |
| Administrator | `admin@rencanakita-demo.test` | semua fitur, akun, unit, log, Tampilan Situs |

> Coba ini: masuk sebagai **Perencana**, buka **Laporan Triwulan**, pilih laporan berstatus *Diajukan*, lalu **Kembalikan dengan
> catatan**. Masuk sebagai **Staf Dinas PU**, buka kegiatan yang sama, perbaiki uraiannya, dan **Ajukan** lagi. Kembali ke akun
> Perencana dan **Verifikasi**: progres di dasbor dan linimasa ikut berubah.

## Teknologi

| Bagian | Yang dipakai |
|---|---|
| Tampilan | TypeScript, Vite (multi-halaman), Bootstrap 5.3, Chart.js; desain dari pola portal pemda + Google Stitch |
| Animasi | GSAP 3 (ScrollTrigger, SplitText, Flip), Motion, Lenis, @formkit/auto-animate |
| Server | Hono di Spacefast Functions, validasi dengan zod |
| Database | Space DB (MySQL) di produksi, SQLite di komputer lokal |
| Ekspor | write-excel-file |

## Kualitas & keamanan

- **51 tes otomatis** lulus di SQLite dan MariaDB 10.4: alur laporan, aturan angka kumulatif, batas per unit, verifikasi bersamaan,
  unggah bukti, simulasi, rekap.
- Diuji di browser pada layar 1366 px, 375 px, dan 320 px, tema terang dan gelap, termasuk alur kembalikan → perbaiki → verifikasi.
- Kata sandi di-hash (PBKDF2), sesi aman, perlindungan CSRF, batas percobaan login, staf hanya melihat unitnya sendiri.

Detail: [laporan uji](docs/TEST_REPORT.md) · [review keamanan](docs/SECURITY_REVIEW.md)

## Jalankan di komputer

Butuh Node.js 22.5 atau lebih baru.

```bash
npm install
npm run dev     # API http://127.0.0.1:8792 (SQLite, data demo terisi otomatis) + web http://localhost:5178
```

Hapus `.data/rencanakita.sqlite` untuk mengulang dari data demo awal.

```bash
npm run typecheck && npm test && npm run build      # pemeriksaan sebelum rilis
```

## Dokumentasi

[Riset](docs/RESEARCH.md) · [Spesifikasi produk](docs/PRODUCT_SPEC.md) · [Arsitektur](docs/ARCHITECTURE.md) ·
[Database](docs/DATABASE_DESIGN.md) · [API](docs/API_DOCUMENTATION.md) · [Sistem desain](docs/DESIGN_SYSTEM.md) ·
[Panduan pengguna](docs/USER_GUIDE.md) · [Laporan uji](docs/TEST_REPORT.md) · [Review keamanan](docs/SECURITY_REVIEW.md) ·
[Deployment](docs/DEPLOYMENT.md) · [Atribusi open source](OPEN_SOURCE_ATTRIBUTIONS.md)

Bagian dari [portofolio 10 aplikasi web layanan publik](https://github.com/asammanis89/government-portfolio).

## Lisensi

Belum ada lisensi (`UNLICENSED`). Lisensi pustaka pihak ketiga: lihat [OPEN_SOURCE_ATTRIBUTIONS.md](OPEN_SOURCE_ATTRIBUTIONS.md).
