# RencanaKita — Riset (2026-11-30)

> RencanaKita adalah demo portofolio independen. Bukan sistem resmi, tidak terhubung ke sistem pemerintah mana pun, dan semua data
> (termasuk anggaran) adalah **simulasi**. Angka anggaran di aplikasi ini bukan APBD dan tidak mewakili anggaran daerah mana pun.

## Masalah
Program dan kegiatan pemerintah daerah biasanya dipantau lewat lembar kerja yang dikirim bolak-balik setiap triwulan. Bappeda menunggu
rekap dari setiap perangkat daerah, angka realisasi fisik dan keuangan sering tidak sinkron, bukti kegiatan tercecer, dan pimpinan baru
melihat keterlambatan saat triwulan sudah lewat.

## Pengguna
| Peran | Kebutuhan |
|---|---|
| **Staf perangkat daerah (OPD)** | Melaporkan progres fisik, realisasi anggaran (simulasi), capaian indikator, kendala, dan bukti untuk kegiatan unitnya. |
| **Perencana (Bappeda)** | Mengelola program, kegiatan, indikator; memverifikasi atau mengembalikan laporan; melihat kegiatan yang terlambat. |
| **Pimpinan** | Membaca dasbor, linimasa, dan laporan tanpa mengubah data. |
| **Administrator** | Akun, unit, log aktivitas, Tampilan Situs, reset data demo. |
| **Publik** | Ringkasan agregat di beranda (tanpa data pribadi). |

## Alur yang dipakai demo
`kegiatan direncanakan → OPD mengisi laporan triwulan (draf) → diajukan → diverifikasi / dikembalikan dengan catatan`. Dasbor menghitung
progres dari laporan yang **sudah diverifikasi**; laporan yang baru diajukan ditampilkan terpisah.

## Rujukan umum (dibaca, tidak diklaim sebagai kepatuhan)
- Permendagri 86/2017 mengatur tata cara perencanaan, pengendalian, dan evaluasi pembangunan daerah; naskahnya mendefinisikan
  pengendalian dan evaluasi sebagai pemantauan serta penilaian realisasi kinerja dan keuangan
  ([peraturan.bpk.go.id](https://peraturan.bpk.go.id/Details/311927/permendagri-no-86-tahun-2017)). Pedoman RKPD sebelumnya
  (Permendagri 18/2016, [lampiran](https://bappeda.pemalangkab.go.id/wp-content/uploads/2016/05/LAMPIRAN_II.pdf)) menyebut evaluasi
  Renja perangkat daerah setiap triwulan. RencanaKita meniru pola triwulan itu; kode program/kegiatan di demo dibuat sendiri, bukan
  nomenklatur resmi.
- PP 77/2007 tentang Lambang Daerah ([peraturan.go.id](https://peraturan.go.id/files/pp77-2007.pdf),
  [peraturan.bpk.go.id](https://peraturan.bpk.go.id/Details/4805)): lambang daerah berupa logo, bendera, bendera jabatan kepala daerah,
  dan himne, ditetapkan dengan Perda. Perda daerah yang dibaca (mis.
  [contoh Perda lambang daerah](https://peraturan.bpk.go.id/Download/105765/PERDA_8_2016%20Lambang%20Daerah.pdf)) menyusun logo dari
  **gambar, sandi (semboyan), dan warna**, dengan perisai sebagai bingkai dan arti untuk setiap unsur.
- Status berlaku peraturan di atas tidak diverifikasi di sesi ini.

## Keputusan soal logo daerah
Pengguna meminta logo kabupaten yang "diduplikat dari web pemerintah lalu dikembangkan". Menyalin lambang daerah yang nyata tidak
dilakukan: `SECURITY_STANDARDS.md` melarang logo dan lambang resmi yang mengesankan dukungan instansi, dan tiruan identitas instansi
nyata bisa menyesatkan. Gantinya dibuat **lambang orisinal "Kabupaten Contoh" (fiktif)** yang mengikuti konvensi umum di atas:
perisai, gambar alam dan pembangunan, pita semboyan, warna bermakna, beserta penjelasan arti di halaman "Tentang lambang". Lambang
ditandai "lambang fiktif untuk demo" dan tidak memakai Garuda, bintang segi lima emas di atas perisai merah-putih, atau unsur lambang
negara lainnya.

## Pustaka animasi (permintaan pengguna: GSAP, Motion, Lenis, plus tambahan)
| Pustaka | Lisensi | Dipakai untuk |
|---|---|---|
| GSAP 3 + ScrollTrigger, SplitText, Flip | GSAP Standard "No Charge" License | bagian yang dipin saat scroll, judul per kata, perpindahan kartu saat filter, hitung naik |
| Motion (motion.dev, paket `motion`) | MIT | animasi pegas pada hover/tekan, `inView` untuk elemen kecil, animasi meter |
| Lenis | MIT | scroll halus, disinkronkan ke ScrollTrigger lewat `gsap.ticker` |
| @formkit/auto-animate | MIT | baris tabel dan daftar yang berubah (tambah, hapus, urut ulang) |
Semua animasi mati saat `prefers-reduced-motion: reduce`; Lenis tidak dipasang sama sekali dalam kondisi itu.
Sumber pola integrasi Lenis + ScrollTrigger: [README Lenis](https://raw.githubusercontent.com/darkroomengineering/lenis/main/README.md).
Lisensi diperiksa ulang dari `package.json` di `node_modules` setelah pemasangan.
