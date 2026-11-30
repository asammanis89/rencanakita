"""Generates the page shells (head + #page markup + module script). Run: python -I scripts/gen-pages.py"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPINNER = '<div class="state-box"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Memuat…</span></div></div>'
DESC = "RencanaKita — demo pemantauan program dan kegiatan daerah Kabupaten Contoh (proyek portofolio independen, data dan anggaran simulasi)."
DEMO = "Demo portofolio independen — bukan sistem resmi pemerintah. Data dan anggaran simulasi."
HERO_TITLE = "RencanaKita"
HERO_TEXT = "Portal pemantauan program dan kegiatan pembangunan Kabupaten Contoh"
AUTH_TITLE = "Masuk ke ruang kerja RencanaKita"
AUTH_TEXT = "Perangkat daerah melaporkan progres setiap triwulan, Bappeda memverifikasi, pimpinan memantau dari satu dasbor."


def page(path, title, body, script, extra="", wrap=True):
    target = ROOT / path
    target.parent.mkdir(parents=True, exist_ok=True)
    content = f"""    <div id="page" hidden>
{body}
    </div>{extra}""" if wrap else body
    target.write_text(f"""<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <script src="/theme-init.js"></script>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="{DESC}" />
    <meta name="robots" content="noindex" />
    <title>{title} · RencanaKita</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  </head>
  <body>
{content}
    <script type="module" src="/src/client/pages/{script}.ts"></script>
  </body>
</html>
""", encoding="utf-8")


def band(kicker, icon, h1, lead, actions="", h1_id="", lead_id="", crumb=""):
    return f"""      <section class="band ornament"><div class="container-app">
        <div>{crumb}<span class="kicker"><i class="bi bi-{icon}" aria-hidden="true"></i>{kicker}</span><h1{f' id="{h1_id}"' if h1_id else ''}>{h1}</h1><p class="lead-sm"{f' id="{lead_id}"' if lead_id else ''}>{lead}</p></div>
        {f'<div class="d-flex flex-wrap gap-2">{actions}</div>' if actions else ''}
      </div></section>"""


def panel(label, inner, extra_class=""):
    return f"""<div class="panel has-vlabel {extra_class}"><div class="vlabel" aria-hidden="true"><span>{label}</span></div><div class="panel-body">{inner}</div></div>"""


# ---------------------------------------------------------------- public home (scroll story)
page("index.html", "Beranda", f"""      <section class="hero ornament" id="beranda" aria-labelledby="hero-title">
        <div class="container-app">
          <span class="kicker" style="color:var(--cream)"><i class="bi bi-shield-check" aria-hidden="true"></i>Sistem pemantauan program &amp; kegiatan daerah</span><br />
          <img class="emblem mt-3" src="/brand/lambang.svg" alt="Lambang fiktif Kabupaten Contoh" width="132" height="162" />
          <h1 id="hero-title" data-editable="hero_title">{HERO_TITLE}</h1>
          <p class="sub mb-1" data-editable="hero_text">{HERO_TEXT}</p>
          <p class="motto mb-0">"Rencana Bersama, Hasil Nyata"</p>
          <form class="hero-search" id="hero-search" role="search" aria-label="Cari program">
            <label class="visually-hidden" for="hero-q">Cari program, kegiatan, atau kecamatan</label>
            <input id="hero-q" type="search" placeholder="Cari program, kegiatan, atau kecamatan…" autocomplete="off" maxlength="80" />
            <button class="btn btn-primary px-4" type="submit">Telusuri <i class="bi bi-arrow-right ms-1" aria-hidden="true"></i></button>
          </form>
          <div class="hero-tags">Topik: <a href="#program" data-q="jalan">Jalan</a><a href="#program" data-q="irigasi">Irigasi</a><a href="#program" data-q="stunting">Stunting</a><a href="#program" data-q="sekolah">Sekolah</a></div>
        </div>
      </section>
      <div class="fan" id="fan" aria-label="Program unggulan"></div>

      <section class="section container-app" aria-label="Angka utama"><div class="row g-3" id="figures">{SPINNER}</div></section>

      <section class="section container-app pt-0" aria-labelledby="about-title">
        {panel("Tentang RencanaKita", '''<span class="kicker"><i class="bi bi-diagram-3" aria-hidden="true"></i>Tata kelola terbuka</span>
          <h2 class="mt-2" id="about-title">Satu tempat untuk rencana, progres, dan bukti kegiatan daerah</h2>
          <p class="lead-sm">Setiap perangkat daerah melaporkan progres fisik dan realisasi anggaran (simulasi) tiap triwulan, lengkap dengan bukti.
          Bappeda memverifikasi sebelum angka tampil di dasbor, jadi yang Anda lihat di sini adalah progres yang sudah diperiksa.</p>
          <div class="row g-3 mt-1">
            <div class="col-md-4"><div class="d-flex gap-2"><i class="bi bi-clipboard-check fs-4 text-primary" aria-hidden="true"></i><div><b>Laporan triwulan</b><div class="small text-muted">Progres kumulatif, realisasi, capaian indikator, kendala.</div></div></div></div>
            <div class="col-md-4"><div class="d-flex gap-2"><i class="bi bi-patch-check fs-4 text-primary" aria-hidden="true"></i><div><b>Diverifikasi Bappeda</b><div class="small text-muted">Hanya laporan terverifikasi yang dihitung.</div></div></div></div>
            <div class="col-md-4"><div class="d-flex gap-2"><i class="bi bi-calculator fs-4 text-primary" aria-hidden="true"></i><div><b>Anggaran simulasi</b><div class="small text-muted">Semua rupiah di demo ini angka buatan, bukan APBD.</div></div></div></div>
          </div>''')}
      </section>

      <section class="section container-app" id="program" aria-labelledby="program-title">
        {panel("Program Unggulan", f'''<div class="section-head"><div><span class="kicker"><i class="bi bi-stars" aria-hidden="true"></i>Prioritas tahun ini</span><h2 id="program-title">Program dan progresnya</h2></div>
            <div class="pill-tabs" id="unit-filter" role="group" aria-label="Saring menurut perangkat daerah"></div></div>
          <div class="row g-3" id="program-grid">{SPINNER}</div>''')}
      </section>

      <section class="section container-app" id="peta" aria-labelledby="peta-title">
        <div class="section-head"><div><span class="kicker"><i class="bi bi-map" aria-hidden="true"></i>Sebaran kegiatan</span><h2 id="peta-title">Peta 12 kecamatan</h2></div>
          <p class="text-muted mb-0" style="max-width:46ch">Pilih kecamatan untuk melihat jumlah kegiatan, pagu simulasi, dan progresnya. Peta dan nama kecamatan fiktif.</p></div>
        <div class="map-wrap">
          <div class="panel"><div class="panel-body"><div id="map">{SPINNER}</div><div class="legend mt-2" id="map-legend"></div></div></div>
          <div class="panel"><div class="panel-body" id="map-side" aria-live="polite"></div></div>
        </div>
      </section>

      <section class="section container-app" aria-labelledby="quick-title">
        <h2 class="visually-hidden" id="quick-title">Akses cepat</h2>
        <div class="quick">
          <a href="#program"><i class="bi bi-diagram-3" aria-hidden="true"></i>Program<small>8 program prioritas</small></a>
          <a href="#linimasa"><i class="bi bi-calendar-range" aria-hidden="true"></i>Linimasa<small>TW1–TW4</small></a>
          <a href="/masuk.html"><i class="bi bi-clipboard-check" aria-hidden="true"></i>Laporan Triwulan<small>untuk petugas</small></a>
          <a href="/masuk.html"><i class="bi bi-sliders" aria-hidden="true"></i>Simulasi Anggaran<small>skenario pagu</small></a>
          <a href="/masuk.html"><i class="bi bi-file-earmark-spreadsheet" aria-hidden="true"></i>Rekap &amp; Ekspor<small>Excel</small></a>
          <a href="#lambang"><i class="bi bi-shield" aria-hidden="true"></i>Arti Lambang<small>Kabupaten Contoh</small></a>
        </div>
      </section>

      <section class="section container-app" id="linimasa" aria-labelledby="linimasa-title">
        {panel("Siklus Triwulan", f'''<div class="section-head"><div><span class="kicker"><i class="bi bi-calendar-range" aria-hidden="true"></i>Pengendalian berkala</span><h2 id="linimasa-title">Empat triwulan, satu linimasa</h2></div>
            <p class="text-muted mb-0" style="max-width:44ch">Progres fisik kumulatif (tertimbang pagu) dari laporan yang sudah diverifikasi Bappeda.</p></div>
          <div class="qline" aria-hidden="true"><span id="qline-fill"></span></div>
          <div class="qstrip" id="quarters">{SPINNER}</div>''', "pin-quarters")}
      </section>

      <section class="section container-app" id="lambang" aria-labelledby="lambang-title">
        {panel("Arti Lambang", '''<div class="emblem-panel">
            <div class="frame"><img src="/brand/lambang.svg" alt="Lambang fiktif Kabupaten Contoh" width="230" height="282" loading="lazy" />
              <p class="small text-muted mt-2 mb-0">Lambang fiktif buatan untuk demo portofolio ini, bukan lambang daerah resmi mana pun.</p></div>
            <div><span class="kicker"><i class="bi bi-shield" aria-hidden="true"></i>Gambar, semboyan, warna</span>
              <h2 class="mt-2" id="lambang-title">Makna lambang Kabupaten Contoh</h2>
              <p class="lead-sm">Mengikuti kebiasaan lambang daerah di Indonesia: perisai sebagai bingkai, gambar alam dan pembangunan di dalamnya, dan pita semboyan di bawahnya.</p>
              <div class="meaning mt-3">
                <div><b>Perisai</b>Kesiapan pemerintah daerah melindungi warga dan menjaga rencana pembangunan tetap pada jalurnya.</div>
                <div><b>Matahari terbit, lima sinar</b>Keterbukaan informasi: lima tahap rencana, laporan, verifikasi, evaluasi, dan publikasi.</div>
                <div><b>Dua bukit dan sawah berundak</b>Kekayaan alam dan pertanian yang menjadi tumpuan ekonomi warga.</div>
                <div><b>Sungai berkelok</b>Anggaran dan layanan yang mengalir sampai ke kecamatan terjauh.</div>
                <div><b>Teal dan emas</b>Teal untuk keteduhan dan keberlanjutan, emas untuk hasil kerja yang nyata.</div>
                <div><b>Pita "Rencana Bersama, Hasil Nyata"</b>Rencana disusun bersama warga dan diukur dari hasilnya.</div>
              </div></div></div>''')}
      </section>

      <section class="section container-app pt-0">
        <div class="cta-band ornament"><div><h2>Petugas perangkat daerah dan Bappeda</h2><p>Masuk untuk melaporkan progres triwulan, memverifikasi laporan, dan menyusun simulasi anggaran.</p></div>
          <a class="btn btn-gold btn-lg" href="/masuk.html"><i class="bi bi-box-arrow-in-right me-1" aria-hidden="true"></i>Masuk petugas</a></div>
      </section>""", "home")

# ---------------------------------------------------------------- sign-in
ACCOUNTS = [
    ("admin@rencanakita-demo.test", "Administrator", "AD", "Akun, unit, log, tampilan"),
    ("perencana@rencanakita-demo.test", "Perencana Bappeda", "PB", "Program, verifikasi, simulasi"),
    ("opd@rencanakita-demo.test", "Staf Dinas PU", "PU", "Laporan triwulan unitnya"),
    ("pimpinan@rencanakita-demo.test", "Pimpinan", "PD", "Dasbor dan laporan, baca saja"),
]
accounts = "\n".join(
    f"""              <button type="button" class="btn btn-light demo-account" data-email="{e}"><span class="avatar" aria-hidden="true">{ini}</span>
                <span><span class="fw-bold d-block">{label}</span><small>{hint}</small></span></button>"""
    for e, label, ini, hint in ACCOUNTS
)
page("masuk.html", "Masuk", f"""    <a class="visually-hidden-focusable btn btn-light position-absolute m-2" style="z-index:1100" href="#login-form">Lewati ke formulir masuk</a>
    <div class="demo-banner" role="note"><i class="bi bi-info-circle me-1" aria-hidden="true"></i>{DEMO}</div>
    <div class="auth">
      <section class="auth-side ornament" aria-label="Tentang RencanaKita" data-editable-bg="banner">
        <img src="/brand/lambang.svg" alt="Lambang fiktif Kabupaten Contoh" width="170" height="208" />
        <span class="kicker" style="color:var(--cream)">Pemerintah Kabupaten Contoh (fiktif)</span>
        <h1 data-editable="auth_title">{AUTH_TITLE}</h1>
        <p data-editable="auth_text">{AUTH_TEXT}</p>
      </section>
      <main class="auth-main" id="main">
        <div class="auth-card">
          <div class="d-flex justify-content-between align-items-center mb-3"><a href="/" class="small fw-bold"><i class="bi bi-arrow-left me-1" aria-hidden="true"></i>Kembali ke beranda</a>
            <button type="button" class="theme-toggle" data-theme-toggle aria-label="Tema gelap" aria-pressed="false"><i class="bi bi-moon-stars-fill icon-to-dark" aria-hidden="true"></i><i class="bi bi-sun-fill icon-to-light" aria-hidden="true"></i></button></div>
          <h2 class="mb-1">Masuk petugas</h2>
          <p class="text-muted mb-4">Untuk perangkat daerah, Bappeda, dan pimpinan. Warga dapat melihat ringkasan di <a href="/">beranda</a> tanpa masuk.</p>
          <div id="login-alert" class="alert d-none" role="alert"></div>
          <form id="login-form" novalidate>
            <div class="mb-3"><label for="email" class="form-label">Email</label>
              <input type="email" class="form-control form-control-lg" id="email" name="email" autocomplete="username" required maxlength="150" /></div>
            <div class="mb-3"><label for="password" class="form-label">Kata sandi</label>
              <div class="input-group"><input type="password" class="form-control form-control-lg" id="password" name="password" autocomplete="current-password" required maxlength="200" />
                <button class="btn btn-light" type="button" id="toggle-password" aria-label="Tampilkan kata sandi"><i class="bi bi-eye" aria-hidden="true"></i></button></div></div>
            <button type="submit" class="btn btn-primary btn-lg w-100" id="login-submit"><i class="bi bi-box-arrow-in-right me-1" aria-hidden="true"></i>Masuk</button>
          </form>
          <div class="mt-4">
            <div class="label-caps mb-2">Akun demo · kata sandi <code>Demo12345</code></div>
            <div class="demo-grid">
{accounts}
            </div>
          </div>
        </div>
      </main>
    </div>""", "login", wrap=False)

# ---------------------------------------------------------------- workspace pages
page("app/dashboard.html", "Dasbor", band("Ruang kerja", "speedometer2", "Dasbor pengendalian", "Ringkasan progres program dan kegiatan tahun berjalan.",
     '<a class="btn btn-light" href="/app/timeline.html"><i class="bi bi-calendar-range me-1" aria-hidden="true"></i>Linimasa</a><a class="btn btn-primary" href="/app/reports.html"><i class="bi bi-clipboard-check me-1" aria-hidden="true"></i>Laporan triwulan</a>', lead_id="dash-sub") + f"""
      <div class="container-app page-body"><div id="dash-body">{SPINNER}</div></div>""", "dashboard")

page("app/programs.html", "Program & Kegiatan", band("Rencana kerja", "diagram-3", "Program &amp; kegiatan", "Semua program tahun berjalan beserta kegiatan, perangkat daerah, kecamatan, pagu simulasi, dan progres terverifikasi.",
     '<button class="btn btn-light" id="add-program" hidden><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Program</button><button class="btn btn-primary" id="add-activity" hidden><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Kegiatan</button>') + f"""
      <div class="container-app page-body">
        <div class="panel mb-3"><div class="panel-body">
          <div class="pill-tabs mb-3" id="status-tabs" role="group" aria-label="Saring menurut status kegiatan"></div>
          <form id="filters" class="row g-2 align-items-end" role="search" aria-label="Saring kegiatan">
            <div class="col-md-5"><label class="form-label" for="f-q">Cari</label><input type="search" class="form-control" id="f-q" name="q" maxlength="100" placeholder="Nama, kode, atau kecamatan" /></div>
            <div class="col-md-4"><label class="form-label" for="f-unit">Perangkat daerah</label><select class="form-select" id="f-unit" name="unit_id"></select></div>
            <div class="col-md-3"><label class="form-label" for="f-program">Program</label><select class="form-select" id="f-program" name="program_id"></select></div>
          </form>
        </div></div>
        <div id="program-list">{SPINNER}</div>
      </div>""", "programs", """
    <div class="modal fade" id="program-modal" tabindex="-1" aria-labelledby="program-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered"><form class="modal-content" id="program-form" novalidate>
        <div class="modal-header"><h2 class="modal-title fs-5" id="program-title">Program</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
        <div class="modal-body">
          <div class="row g-3"><div class="col-4"><label class="form-label" for="p-code">Kode *</label><input class="form-control mono" id="p-code" name="code" placeholder="P.09" maxlength="10" required /></div>
          <div class="col-8"><label class="form-label" for="p-unit">Perangkat daerah *</label><select class="form-select" id="p-unit" name="unit_id" required></select></div></div>
          <div class="my-3"><label class="form-label" for="p-name">Nama program *</label><input class="form-control" id="p-name" name="name" maxlength="150" required /></div>
          <div><label class="form-label" for="p-desc">Uraian *</label><textarea class="form-control" id="p-desc" name="description" rows="3" maxlength="600" required></textarea></div>
        </div>
        <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="program-submit">Simpan</button></div>
      </form></div>
    </div>
    <div class="modal fade" id="activity-modal" tabindex="-1" aria-labelledby="activity-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered modal-lg"><form class="modal-content" id="activity-form" novalidate>
        <div class="modal-header"><h2 class="modal-title fs-5" id="activity-title">Kegiatan</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
        <div class="modal-body"><div class="row g-3">
          <div class="col-md-6"><label class="form-label" for="a-program">Program *</label><select class="form-select" id="a-program" name="program_id" required></select></div>
          <div class="col-md-3"><label class="form-label" for="a-code">Kode *</label><input class="form-control mono" id="a-code" name="code" placeholder="P.01.05" maxlength="12" required /></div>
          <div class="col-md-3"><label class="form-label" for="a-unit">Perangkat daerah *</label><select class="form-select" id="a-unit" name="unit_id" required></select></div>
          <div class="col-12"><label class="form-label" for="a-name">Nama kegiatan *</label><input class="form-control" id="a-name" name="name" maxlength="160" required /></div>
          <div class="col-md-4"><label class="form-label" for="a-location">Kecamatan *</label><select class="form-select" id="a-location" name="location" required></select></div>
          <div class="col-6 col-md-4"><label class="form-label" for="a-start">Mulai *</label><input type="date" class="form-control" id="a-start" name="start_date" required /></div>
          <div class="col-6 col-md-4"><label class="form-label" for="a-end">Selesai *</label><input type="date" class="form-control" id="a-end" name="end_date" required /></div>
          <div class="col-md-6"><label class="form-label" for="a-budget">Pagu simulasi (Rp) *</label><input type="number" class="form-control" id="a-budget" name="budget" min="1000000" step="1000000" required aria-describedby="a-budget-help" /><div class="form-text" id="a-budget-help">Angka simulasi untuk demo, bukan APBD.</div></div>
        </div></div>
        <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="activity-submit">Simpan</button></div>
      </form></div>
    </div>""")

page("app/kegiatan.html", "Detail Kegiatan", band("Detail kegiatan", "clipboard-data", "Memuat…", "", '<div class="d-flex flex-wrap gap-2" id="actions"></div>', h1_id="act-title", lead_id="act-sub",
     crumb='<nav aria-label="breadcrumb"><ol class="breadcrumb"><li class="breadcrumb-item"><a href="/app/programs.html">Program &amp; kegiatan</a></li><li class="breadcrumb-item active" aria-current="page" id="crumb">Kegiatan</li></ol></nav>') + f"""
      <div class="container-app page-body"><div id="detail">{SPINNER}</div></div>""", "kegiatan", """
    <div class="modal fade" id="indicator-modal" tabindex="-1" aria-labelledby="indicator-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered"><form class="modal-content" id="indicator-form" novalidate>
        <div class="modal-header"><h2 class="modal-title fs-5" id="indicator-title">Indikator</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
        <div class="modal-body"><div class="row g-3">
          <div class="col-12"><label class="form-label" for="i-name">Nama indikator *</label><input class="form-control" id="i-name" name="name" maxlength="160" required /></div>
          <div class="col-6"><label class="form-label" for="i-unit">Satuan *</label><input class="form-control" id="i-unit" name="unit_label" maxlength="20" required placeholder="km, orang, %" /></div>
          <div class="col-6"><label class="form-label" for="i-polarity">Arah *</label><select class="form-select" id="i-polarity" name="polarity"><option value="naik">Makin besar makin baik</option><option value="turun">Makin kecil makin baik</option></select></div>
          <div class="col-6"><label class="form-label" for="i-baseline">Baseline *</label><input type="number" step="any" class="form-control" id="i-baseline" name="baseline" required /></div>
          <div class="col-6"><label class="form-label" for="i-target">Target *</label><input type="number" step="any" class="form-control" id="i-target" name="target" required /></div>
        </div></div>
        <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="indicator-submit">Simpan</button></div>
      </form></div>
    </div>
    <div class="modal fade" id="return-modal" tabindex="-1" aria-labelledby="return-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered"><form class="modal-content" id="return-form" novalidate>
        <div class="modal-header"><h2 class="modal-title fs-5" id="return-title">Kembalikan laporan</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
        <div class="modal-body"><label class="form-label" for="note">Catatan untuk perangkat daerah *</label><textarea class="form-control" id="note" name="note" rows="4" maxlength="500" required aria-describedby="note-help"></textarea>
          <div class="form-text" id="note-help">Jelaskan apa yang perlu diperbaiki, minimal 10 karakter.</div></div>
        <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="return-submit">Kembalikan</button></div>
      </form></div>
    </div>""")

page("app/reports.html", "Laporan Triwulan", band("Pengendalian", "clipboard-check", "Laporan triwulan", "Antrean verifikasi dan riwayat laporan progres semua kegiatan.", lead_id="reports-sub", h1_id="reports-title") + """
      <div class="container-app page-body">
        <div class="panel mb-3"><div class="panel-body">
          <div class="pill-tabs mb-3" id="status-tabs" role="group" aria-label="Saring menurut status laporan"></div>
          <form id="filters" class="row g-2 align-items-end" aria-label="Saring laporan">
            <div class="col-6 col-md-3"><label class="form-label" for="f-quarter">Triwulan</label><select class="form-select" id="f-quarter" name="quarter"></select></div>
            <div class="col-6 col-md-5"><label class="form-label" for="f-unit">Perangkat daerah</label><select class="form-select" id="f-unit" name="unit_id"></select></div>
          </form>
        </div></div>
        <div class="panel"><div class="table-responsive"><table class="table table-hover table-stack">
          <caption class="visually-hidden">Laporan triwulan</caption>
          <thead><tr><th>Kegiatan</th><th>Perangkat daerah</th><th>Triwulan</th><th>Progres fisik</th><th>Realisasi (simulasi)</th><th>Status</th><th class="text-end">Aksi</th></tr></thead>
          <tbody id="rows" data-auto-animate></tbody></table></div>
          <div id="empty"></div><div id="pager"></div></div>
      </div>""", "reports")

page("app/timeline.html", "Linimasa", band("Jadwal", "calendar-range", "Linimasa kegiatan", "Setiap batang adalah satu kegiatan; isian batang menunjukkan progres fisik terverifikasi. Garis emas menandai hari ini.",
     '<div class="d-flex gap-2 align-items-end"><div><label class="form-label text-white small mb-1" for="f-unit">Perangkat daerah</label><select class="form-select form-select-sm" id="f-unit"></select></div></div>') + f"""
      <div class="container-app page-body"><div class="panel"><div class="panel-body">
        <div class="legend mb-3"><span><i style="background:var(--teal)"></i>Progres terverifikasi</span><span><i style="background:var(--gold)"></i>Terlambat</span><span><i style="background:var(--surface);border:1px dashed var(--input-line)"></i>Belum mulai</span></div>
        <div class="gantt" id="gantt">{SPINNER}</div></div></div></div>""", "timeline")

page("app/simulator.html", "Simulasi Anggaran", band("Anggaran simulasi", "sliders", "Simulasi anggaran", "Geser persentase per program untuk melihat dampaknya. Simulasi tidak pernah mengubah pagu kegiatan.",
     '<button class="btn btn-primary" id="save-scenario" hidden><i class="bi bi-save me-1" aria-hidden="true"></i>Simpan skenario</button>') + f"""
      <div class="container-app page-body">
        <div class="alert alert-note small"><i class="bi bi-calculator me-1" aria-hidden="true"></i>Semua angka rupiah di halaman ini adalah <b>anggaran simulasi</b> untuk demo, bukan APBD Kabupaten mana pun.</div>
        <div class="row g-3">
          <div class="col-xl-7"><div class="panel"><div class="panel-body">
            <div class="d-flex flex-wrap gap-2 align-items-end mb-2"><div class="flex-grow-1"><label class="form-label" for="scenario">Skenario</label><select class="form-select" id="scenario"></select></div>
              <button type="button" class="btn btn-light" id="reset-sliders"><i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>Nol-kan</button>
              <button type="button" class="btn btn-light" id="delete-scenario" hidden><i class="bi bi-trash me-1" aria-hidden="true"></i>Hapus</button></div>
            <div id="sliders">{SPINNER}</div></div></div></div>
          <div class="col-xl-5"><div class="panel" style="position:sticky;top:6rem"><div class="panel-body" id="sim-summary"></div></div></div>
        </div>
      </div>""", "simulator", """
    <div class="modal fade" id="scenario-modal" tabindex="-1" aria-labelledby="scenario-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered"><form class="modal-content" id="scenario-form" novalidate>
        <div class="modal-header"><h2 class="modal-title fs-5" id="scenario-title">Simpan skenario</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
        <div class="modal-body"><div class="mb-3"><label class="form-label" for="s-name">Nama skenario *</label><input class="form-control" id="s-name" name="name" maxlength="80" required /></div>
          <div><label class="form-label" for="s-desc">Keterangan</label><textarea class="form-control" id="s-desc" name="description" rows="2" maxlength="300"></textarea></div></div>
        <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="scenario-submit">Simpan</button></div>
      </form></div>
    </div>""")

page("app/recap.html", "Rekap & Ekspor", band("Laporan", "file-earmark-spreadsheet", "Rekap &amp; ekspor", "Rekap pagu simulasi, realisasi, dan progres menurut program, perangkat daerah, atau kecamatan.",
     '<button class="btn btn-light" id="print"><i class="bi bi-printer me-1" aria-hidden="true"></i>Cetak</button><button class="btn btn-primary" id="export"><i class="bi bi-file-earmark-spreadsheet me-1" aria-hidden="true"></i>Ekspor Excel</button>') + f"""
      <div class="container-app page-body">
        <div class="panel mb-3"><div class="panel-body"><div class="pill-tabs" id="group-tabs" role="group" aria-label="Kelompokkan menurut"></div></div></div>
        <div class="row g-3">
          <div class="col-xl-7"><div class="panel"><div class="table-responsive"><table class="table table-stack">
            <caption class="visually-hidden">Rekap</caption>
            <thead><tr><th>Kelompok</th><th>Kegiatan</th><th>Pagu (simulasi)</th><th>Realisasi (simulasi)</th><th>Progres</th><th>Terlambat</th></tr></thead>
            <tbody id="rows" data-auto-animate></tbody></table></div></div></div>
          <div class="col-xl-5"><div class="panel"><div class="panel-body"><h2 class="h6">Pagu vs realisasi (simulasi)</h2><div class="chart-box" style="height:380px"><canvas id="chart" role="img" aria-label="Grafik pagu dan realisasi simulasi per kelompok"></canvas></div><div id="chart-table"></div></div></div></div>
        </div>
      </div>""", "recap")

page("app/units.html", "Unit", band("Administrasi", "buildings", "Perangkat daerah", "Unit penanggung jawab program dan kegiatan.",
     '<button class="btn btn-primary" id="add"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Tambah unit</button>') + """
      <div class="container-app page-body"><div class="panel"><div class="table-responsive"><table class="table table-stack">
        <thead><tr><th>Kode</th><th>Nama</th><th>Kegiatan</th><th>Akun</th><th class="text-end">Aksi</th></tr></thead>
        <tbody id="rows"></tbody></table></div></div></div>""", "units", """
    <div class="modal fade" id="unit-modal" tabindex="-1" aria-labelledby="unit-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered"><form class="modal-content" id="unit-form" novalidate>
        <div class="modal-header"><h2 class="modal-title fs-5" id="unit-title">Unit</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
        <div class="modal-body"><div class="mb-3"><label class="form-label" for="u-code">Kode *</label><input class="form-control mono" id="u-code" name="code" maxlength="15" required /></div>
          <div><label class="form-label" for="u-name">Nama *</label><input class="form-control" id="u-name" name="name" maxlength="150" required /></div></div>
        <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="unit-submit">Simpan</button></div>
      </form></div>
    </div>""")

page("app/users.html", "Akun", band("Administrasi", "people", "Akun pengguna", "Administrator, perencana, staf perangkat daerah (wajib punya unit), dan pimpinan.",
     '<button class="btn btn-primary" id="add"><i class="bi bi-person-plus me-1" aria-hidden="true"></i>Tambah akun</button>') + """
      <div class="container-app page-body">
        <div class="panel mb-3"><div class="panel-body"><form id="filters" class="row g-2 align-items-end" role="search" aria-label="Saring akun">
          <div class="col-md-6"><label class="form-label" for="f-q">Cari nama / email</label><input type="search" class="form-control" id="f-q" name="q" maxlength="100" /></div>
          <div class="col-md-4"><label class="form-label" for="f-role">Peran</label><select class="form-select" id="f-role" name="role"></select></div>
        </form></div></div>
        <div class="panel"><div class="table-responsive"><table class="table table-hover table-stack">
          <thead><tr><th>Nama</th><th>Peran</th><th>Unit</th><th>Status</th><th>Login terakhir</th><th class="text-end">Aksi</th></tr></thead>
          <tbody id="rows"></tbody></table></div><div id="empty"></div><div id="pager"></div></div>
      </div>""", "users", """
    <div class="modal fade" id="user-modal" tabindex="-1" aria-labelledby="user-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered"><form class="modal-content" id="user-form" novalidate>
        <div class="modal-header"><h2 class="modal-title fs-5" id="user-title">Akun</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
        <div class="modal-body">
          <div class="mb-3"><label class="form-label" for="u-name">Nama *</label><input class="form-control" id="u-name" name="name" required maxlength="100" /></div>
          <div class="mb-3"><label class="form-label" for="u-email">Email *</label><input type="email" class="form-control" id="u-email" name="email" required maxlength="150" /></div>
          <div class="mb-3"><label class="form-label" for="u-role">Peran *</label><select class="form-select" id="u-role" name="role" required></select></div>
          <div class="mb-3"><label class="form-label" for="u-unit">Unit <span id="unit-required">*</span></label><select class="form-select" id="u-unit" name="unit_id" aria-describedby="unit-help"></select><div class="form-text" id="unit-help">Wajib untuk staf perangkat daerah.</div></div>
          <div class="mb-3"><label class="form-label" for="u-password">Kata sandi <span id="pw-required">*</span></label>
            <input type="password" class="form-control" id="u-password" name="password" autocomplete="new-password" maxlength="100" aria-describedby="pw-help" />
            <div class="form-text" id="pw-help">Minimal 8 karakter, mengandung huruf dan angka.</div></div>
          <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="u-active" name="is_active" checked /><label class="form-check-label" for="u-active">Akun aktif</label></div>
        </div>
        <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="user-submit">Simpan</button></div>
      </form></div>
    </div>""")

page("app/log.html", "Log Aktivitas", band("Administrasi", "clock-history", "Log aktivitas", "Jejak audit: siapa melakukan apa dan kapan. Log tidak dapat diubah dari aplikasi.") + """
      <div class="container-app page-body">
        <div class="panel mb-3"><div class="panel-body"><form id="filters" class="row g-2 align-items-end" role="search" aria-label="Saring log">
          <div class="col-md-4"><label class="form-label" for="f-q">Cari deskripsi / pengguna</label><input type="search" class="form-control" id="f-q" name="q" maxlength="100" /></div>
          <div class="col-md-3"><label class="form-label" for="f-action">Aksi</label><select class="form-select" id="f-action" name="action"></select></div>
          <div class="col-6 col-md-2"><label class="form-label" for="f-from">Dari</label><input type="date" class="form-control" id="f-from" name="from" /></div>
          <div class="col-6 col-md-2"><label class="form-label" for="f-to">Sampai</label><input type="date" class="form-control" id="f-to" name="to" /></div>
          <div class="col-md-1"><button type="reset" class="btn btn-light w-100">Reset</button></div>
        </form></div></div>
        <div class="panel"><div class="table-responsive"><table class="table table-stack">
          <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Deskripsi</th><th>IP</th></tr></thead>
          <tbody id="rows"></tbody></table></div><div id="empty"></div><div id="pager"></div></div>
      </div>""", "log")

page("app/account.html", "Akun Saya", band("Akun", "person-gear", "Akun saya", "Informasi akun dan penggantian kata sandi.", '<button type="button" class="btn btn-light" id="demo-reset" hidden><i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>Pulihkan data demo</button>') + """
      <div class="container-app page-body"><div class="row g-3">
        <div class="col-lg-5"><div class="panel h-100"><div class="panel-body"><h2 class="h6"><i class="bi bi-person-badge me-1" aria-hidden="true"></i>Informasi akun</h2><dl class="dl-grid" id="account-info"></dl></div></div></div>
        <div class="col-lg-7"><form class="panel" id="password-form" novalidate><div class="panel-body">
          <h2 class="h6"><i class="bi bi-shield-lock me-1" aria-hidden="true"></i>Ganti kata sandi</h2>
          <div class="alert alert-note small"><i class="bi bi-info-circle me-1" aria-hidden="true"></i>Akun demo dipakai bersama, jadi kata sandinya tidak bisa diganti di demo publik.</div>
          <div class="mb-3"><label class="form-label" for="current_password">Kata sandi saat ini *</label><input type="password" class="form-control" id="current_password" name="current_password" autocomplete="current-password" required /></div>
          <div class="mb-3"><label class="form-label" for="password">Kata sandi baru *</label><input type="password" class="form-control" id="password" name="password" autocomplete="new-password" required minlength="8" maxlength="100" aria-describedby="password-help" /><div class="form-text" id="password-help">Minimal 8 karakter, mengandung huruf dan angka.</div></div>
          <div class="mb-3"><label class="form-label" for="password_confirmation">Ulangi kata sandi baru *</label><input type="password" class="form-control" id="password_confirmation" name="password_confirmation" autocomplete="new-password" required /></div>
          <div class="text-end"><button type="submit" class="btn btn-primary" id="password-submit">Simpan kata sandi</button></div>
        </div></form></div>
      </div></div>""", "account")

page("app/site.html", "Tampilan Situs", band("Administrasi", "image", "Tampilan situs", "Ganti gambar latar dan teks beranda serta halaman masuk.",
     '<a class="btn btn-light" href="/"><i class="bi bi-eye me-1" aria-hidden="true"></i>Lihat beranda</a><button type="button" class="btn btn-light" id="reset-site"><i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>Kembalikan ke bawaan</button>') + f"""
      <div class="container-app page-body">
        <div class="alert alert-note small" role="note"><i class="bi bi-info-circle me-1" aria-hidden="true"></i>Perubahan hanya tersimpan di browser Anda. Pengunjung lain tetap melihat tampilan bawaan.</div>
        <div class="row g-3">
          <div class="col-lg-6"><div class="panel h-100"><div class="panel-body">
            <h2 class="h6"><i class="bi bi-image me-1" aria-hidden="true"></i>Gambar latar halaman masuk</h2>
            <img class="preview-img rounded-3 mb-3" id="banner-preview" src="/img/ornamen.svg" alt="Pratinjau gambar" width="800" height="450" />
            <div class="dropzone" id="banner-drop"><i class="bi bi-cloud-arrow-up fs-2 d-block mb-1" aria-hidden="true"></i><p class="mb-3">Seret gambar ke sini, atau pilih dari perangkat Anda.</p>
              <div class="text-start mx-auto" style="max-width: 26rem"><label class="form-label" for="banner-file">Pilih gambar</label>
                <input class="form-control" type="file" id="banner-file" name="banner" accept="image/jpeg,image/png,image/webp" aria-describedby="banner-file-help banner-file-error" />
                <div class="invalid-feedback" id="banner-file-error"></div><div class="form-text" id="banner-file-help">JPG, PNG, atau WebP, maksimal 2 MB.</div></div></div>
          </div></div></div>
          <div class="col-lg-6"><form class="panel h-100" id="text-form" novalidate><div class="panel-body">
            <h2 class="h6"><i class="bi bi-fonts me-1" aria-hidden="true"></i>Teks</h2>
            <div class="label-caps mb-2">Beranda</div>
            <div class="mb-3"><label class="form-label" for="hero_title">Judul</label><input class="form-control" id="hero_title" name="hero_title" placeholder="{HERO_TITLE}" aria-describedby="text-help" /></div>
            <div class="mb-3"><label class="form-label" for="hero_text">Keterangan</label><textarea class="form-control" id="hero_text" name="hero_text" rows="2" placeholder="{HERO_TEXT}" aria-describedby="text-help"></textarea></div>
            <div class="label-caps mb-2">Halaman masuk</div>
            <div class="mb-3"><label class="form-label" for="auth_title">Judul</label><input class="form-control" id="auth_title" name="auth_title" placeholder="{AUTH_TITLE}" aria-describedby="text-help" /></div>
            <div class="mb-3"><label class="form-label" for="auth_text">Keterangan</label><textarea class="form-control" id="auth_text" name="auth_text" rows="3" placeholder="{AUTH_TEXT}" aria-describedby="text-help"></textarea></div>
            <div class="form-text mb-3" id="text-help">Biarkan kosong untuk memakai teks bawaan.</div>
            <div class="text-end"><button type="submit" class="btn btn-primary" id="text-submit">Simpan teks</button></div>
          </div></form></div>
        </div>
      </div>""", "site")
print("pages written")
