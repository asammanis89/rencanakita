"""Generates the page shells (head + #page markup + module script). Run: python -I scripts/gen-pages.py"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPINNER = '<div class="state-box"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Memuat…</span></div></div>'
DESC = "DesaHub — demo layanan surat desa secara daring (proyek portofolio independen, data sintetis)."
DEMO = "Demo portofolio independen — bukan sistem resmi pemerintah. Data sintetis."
HERO_TITLE = "Urus surat desa dari rumah"
HERO_TEXT = "Ajukan surat keterangan tanpa antre di balai desa, pantau prosesnya, lalu unduh surat PDF yang sudah ditandatangani kepala desa."
AUTH_TITLE = "Satu pintu untuk surat warga Desa Contoh Makmur."
AUTH_TEXT = "Operator memeriksa berkas, kepala desa menandatangani, nomor surat terbit otomatis. Warga cukup memantau dari HP."
CREDIT = "Gambar sawah: ilustrasi buatan AI (Google Stitch), bukan foto lokasi nyata."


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
    <title>{title} · DesaHub</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  </head>
  <body>
{content}
    <script type="module" src="/src/client/pages/{script}.ts"></script>
  </body>
</html>
""", encoding="utf-8")


def band(eyebrow, h1, lead, actions="", h1_id="", lead_id="", crumb=""):
    h1_attr = f' id="{h1_id}"' if h1_id else ""
    lead_attr = f' id="{lead_id}"' if lead_id else ""
    return f"""      <div class="page-band"><div class="container-app">
        <div>{crumb}<span class="eyebrow">{eyebrow}</span><h1{h1_attr}>{h1}</h1><p class="lead-sm"{lead_attr}>{lead}</p></div>
        {f'<div class="d-flex flex-wrap gap-2">{actions}</div>' if actions else ''}
      </div></div>"""


# ---------------------------------------------------------------- public home: hero + letter types + request form
page("index.html", "Layanan Surat Desa", f"""      <section class="hero container-app" aria-labelledby="hero-title">
        <div class="row g-3">
          <div class="col-lg-7"><div class="hero-card">
            <span class="eyebrow">Layanan mandiri warga · Desa Contoh Makmur</span>
            <h1 id="hero-title" data-editable="hero_title">{HERO_TITLE}</h1>
            <p class="lede" data-editable="hero_text">{HERO_TEXT}</p>
            <form class="track-box mt-3" action="/lacak.html" method="get" role="search" aria-label="Lacak permohonan">
              <label class="label-caps d-block mb-2" for="hero-code">Sudah mengajukan? Lacak dengan kode</label>
              <div class="input-group"><span class="input-group-text bg-transparent"><i class="bi bi-search" aria-hidden="true"></i></span>
                <input class="form-control mono text-uppercase" id="hero-code" name="kode" placeholder="DH-7K3MQ9" maxlength="9" autocomplete="off" required />
                <button class="btn btn-outline-maroon" type="submit">Lacak status</button></div>
            </form>
            <div class="d-flex flex-wrap gap-2 mt-3">
              <a class="btn btn-primary btn-lg" href="#ajukan"><i class="bi bi-file-earmark-plus me-1" aria-hidden="true"></i>Ajukan surat sekarang</a>
              <a class="btn btn-light btn-lg" href="#cara-kerja">Cara kerjanya</a>
            </div>
          </div></div>
          <div class="col-lg-5"><aside class="hero-side" aria-label="Ringkasan layanan">
            <div class="hero-photo" data-editable-bg="banner" role="img" aria-label="Ilustrasi sawah berundak di pagi hari"></div>
            <div class="side-body">
              <h2>Layanan surat bulan ini</h2>
              <div class="figure-row" id="public-stats"><div><b>—</b><span>surat selesai</span></div><div><b>—</b><span>rata-rata jam proses</span></div><div><b>—</b><span>sedang diproses</span></div></div>
              <p class="credit">{CREDIT}</p>
            </div>
          </aside></div>
        </div>
      </section>

      <section class="section container-app" id="ajukan" aria-labelledby="ajukan-title">
        <div class="section-head"><div><span class="eyebrow">Langkah 1 · Pilih jenis surat</span><h2 id="ajukan-title">Surat apa yang Anda perlukan?</h2></div>
          <p class="text-muted mb-0" style="max-width:46ch">Pilih satu jenis surat. Formulir di bawah menyesuaikan isian khususnya.</p></div>
        <div class="type-grid" id="types" role="group" aria-label="Jenis surat">{SPINNER}</div>

        <div class="form-shell mt-4" id="form-shell">
          <aside class="form-aside">
            <div class="label-caps">Persyaratan</div>
            <div id="req-text" class="mt-1">Pilih jenis surat untuk melihat persyaratannya.</div>
            <div class="label-caps mt-3">Yang perlu diketahui</div>
            <ul>
              <li>Gunakan NIK demo berformat <span class="mono">DEMO-</span> + 10 angka. Jangan memasukkan NIK asli.</li>
              <li>Lampiran boleh dikosongkan. Bila diisi: PDF, JPG, atau PNG, maksimal 2 MB.</li>
              <li>Nomor surat baru terbit saat kepala desa menandatangani.</li>
            </ul>
            <div class="label-caps">Pola nomor surat</div>
            <div class="mono small mt-1">SKU/007/DS-CMK/XI/2026</div>
            <div class="small text-muted">jenis / urut / kode desa / bulan / tahun</div>
          </aside>
          <div class="form-main">
            <div id="signed-in-note"></div>
            <form id="request-form" novalidate aria-labelledby="form-title">
              <h3 class="h5 mb-3" id="form-title">Formulir permohonan</h3>
              <div id="request-fields"></div>
            </form>
            <div id="success" hidden></div>
          </div>
        </div>
      </section>

      <section class="section container-app" id="cara-kerja" aria-labelledby="flow-title">
        <div class="section-head"><div><span class="eyebrow">Alur layanan</span><h2 id="flow-title">Dari formulir sampai surat PDF</h2></div></div>
        <div class="steps-strip">
          <div class="step-card"><span class="no">01</span><h3>Ajukan</h3><p>Isi formulir dari HP atau komputer. Anda langsung mendapat kode lacak.</p></div>
          <div class="step-card"><span class="no">02</span><h3>Diperiksa operator</h3><p>Operator desa mencocokkan data. Bila ada yang kurang, Anda diminta memperbaiki.</p></div>
          <div class="step-card"><span class="no">03</span><h3>Ditandatangani kepala desa</h3><p>Saat tanda tangan, nomor surat terbit otomatis dan tercatat di buku agenda.</p></div>
          <div class="step-card"><span class="no">04</span><h3>Unduh PDF</h3><p>Surat bisa diunduh lewat kode lacak. Kode QR di surat membuka halaman verifikasi.</p></div>
        </div>
      </section>""", "home")

# ---------------------------------------------------------------- public tracking
page("lacak.html", "Lacak Permohonan", band("Pelacakan permohonan", "Lacak permohonan", "Masukkan kode lacak yang Anda terima saat mengajukan surat.",
     """<form id="track-form" class="d-flex flex-wrap gap-2" role="search" aria-label="Lacak permohonan" novalidate>
          <label class="visually-hidden" for="kode">Kode lacak</label>
          <input class="form-control mono text-uppercase" style="max-width:14rem" id="kode" name="kode" placeholder="DH-7K3MQ9" maxlength="9" autocomplete="off" required />
          <button class="btn btn-primary" type="submit" id="track-submit"><i class="bi bi-search me-1" aria-hidden="true"></i>Lacak</button></form>""") + f"""
      <div class="container-app page-body"><div id="track-result"><div class="card"><div class="card-body">
        <div class="empty-state"><i class="bi bi-upc-scan" aria-hidden="true"></i><div class="fw-semibold text-body">Belum ada kode yang dicari.</div>
        <div class="small">Kode lacak berbentuk <span class="mono">DH-</span> diikuti 6 huruf/angka. Coba kode demo <a href="/lacak.html?kode=DH-DESA26" class="mono">DH-DESA26</a>.</div></div>
      </div></div></div></div>""", "track")

# ---------------------------------------------------------------- public verification
page("verifikasi.html", "Verifikasi Surat", band("Verifikasi keaslian", "Verifikasi surat", "Kode QR pada surat membuka halaman ini. Anda juga bisa mengetik kode verifikasi 12 karakter.",
     """<form id="verify-form" class="d-flex flex-wrap gap-2" role="search" aria-label="Verifikasi surat" novalidate>
          <label class="visually-hidden" for="kode">Kode verifikasi</label>
          <input class="form-control mono text-uppercase" style="max-width:16rem" id="kode" name="kode" placeholder="12 karakter" maxlength="12" autocomplete="off" required />
          <button class="btn btn-primary" type="submit" id="verify-submit"><i class="bi bi-patch-check me-1" aria-hidden="true"></i>Periksa</button></form>""") + """
      <div class="container-app page-body"><div id="verify-result"><div class="card"><div class="card-body"><div class="empty-state"><i class="bi bi-qr-code-scan" aria-hidden="true"></i>
        <div class="fw-semibold text-body">Pindai kode QR di surat, atau ketik kodenya di atas.</div><div class="small">Halaman ini hanya menampilkan nomor, jenis, tanggal, dan penandatangan surat. Nama pemohon disamarkan.</div></div>
      </div></div></div></div>""", "verify")

# ---------------------------------------------------------------- sign-in (split, own layout)
ACCOUNTS = [
    ("admin@desahub-demo.test", "Administrator", "AD", "Jenis surat, akun, log, tampilan"),
    ("operator@desahub-demo.test", "Operator desa", "OP", "Periksa dan siapkan surat"),
    ("kades@desahub-demo.test", "Kepala desa", "KD", "Tanda tangani surat"),
    ("warga@desahub-demo.test", "Warga", "SR", "Siti Rahmawati, permohonan sendiri"),
]
accounts = "\n".join(
    f"""              <button type="button" class="btn btn-light demo-account" data-email="{e}"><span class="avatar" aria-hidden="true">{ini}</span>
                <span><span class="fw-semibold d-block">{label}</span><small>{hint}</small></span></button>"""
    for e, label, ini, hint in ACCOUNTS
)
page("masuk.html", "Masuk", f"""    <a class="visually-hidden-focusable btn btn-light position-absolute m-2" style="z-index:1100" href="#login-form">Lewati ke formulir masuk</a>
    <div class="demo-banner" role="note"><i class="bi bi-info-circle me-1" aria-hidden="true"></i>{DEMO}</div>
    <div class="auth">
      <section class="auth-side" aria-label="Tentang DesaHub" data-editable-bg="banner">
        <a class="brand mb-auto" href="/"><b>DesaHub</b><small>Desa Contoh Makmur</small></a>
        <span class="eyebrow mt-4" style="color:#f3d9de">Portal warga &amp; aparatur desa</span>
        <h1 data-editable="auth_title">{AUTH_TITLE}</h1>
        <p data-editable="auth_text">{AUTH_TEXT}</p>
        <p class="credit">{CREDIT}</p>
      </section>
      <main class="auth-main" id="main">
        <div class="auth-card">
          <div class="d-flex justify-content-between align-items-center mb-3"><a href="/" class="small"><i class="bi bi-arrow-left me-1" aria-hidden="true"></i>Kembali ke beranda</a>
            <button type="button" class="theme-toggle on-light" data-theme-toggle aria-label="Tema gelap" aria-pressed="false"><i class="bi bi-moon-stars-fill icon-to-dark" aria-hidden="true"></i><i class="bi bi-sun-fill icon-to-light" aria-hidden="true"></i></button></div>
          <h2 class="mb-1">Masuk ke DesaHub</h2>
          <p class="text-muted mb-4">Untuk petugas desa dan warga yang punya akun. Tanpa akun pun Anda tetap bisa <a href="/#ajukan">mengajukan surat</a>.</p>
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

# ---------------------------------------------------------------- dashboard (staff)
page("app/dashboard.html", "Dasbor", band("Ruang kerja desa", "Dasbor layanan surat", "Ringkasan permohonan dan antrean kerja hari ini.",
     '<a class="btn btn-light" href="/app/register.html"><i class="bi bi-journal-text me-1" aria-hidden="true"></i>Buku agenda</a><a class="btn btn-primary" href="/app/requests.html"><i class="bi bi-inboxes me-1" aria-hidden="true"></i>Buka permohonan</a>',
     lead_id="dash-sub") + f"""
      <div class="container-app page-body"><div id="dash-body">{SPINNER}</div></div>""", "dashboard")

# ---------------------------------------------------------------- request list (staff: master–detail; citizen: cards)
page("app/requests.html", "Permohonan", band("Layanan surat", "Daftar permohonan", "Pilih baris untuk melihat ringkasannya, lalu buka detail untuk memproses.",
     '<a class="btn btn-primary" href="/#ajukan" id="new-request" hidden><i class="bi bi-file-earmark-plus me-1" aria-hidden="true"></i>Ajukan surat</a>',
     h1_id="list-title", lead_id="list-sub") + """
      <div class="container-app page-body">
        <div class="card mb-3"><div class="card-body">
          <div class="status-tabs mb-3" id="status-tabs" role="group" aria-label="Saring menurut status"></div>
          <form id="filters" class="row g-2 align-items-end" role="search" aria-label="Saring permohonan">
            <div class="col-md-5"><label class="form-label" for="f-q">Cari</label><input type="search" class="form-control" id="f-q" name="q" maxlength="100" placeholder="Nama, kode lacak, NIK demo, atau nomor surat" /></div>
            <div class="col-md-3"><label class="form-label" for="f-type">Jenis surat</label><select class="form-select" id="f-type" name="letter_type_id"></select></div>
            <div class="col-6 col-md-2"><label class="form-label" for="f-from">Dari tanggal</label><input type="date" class="form-control" id="f-from" name="from" /></div>
            <div class="col-6 col-md-2"><label class="form-label" for="f-to">Sampai</label><input type="date" class="form-control" id="f-to" name="to" /></div>
          </form>
        </div></div>
        <div class="split" id="staff-view" hidden>
          <div class="card">
            <div class="table-responsive"><table class="table table-hover table-stack">
              <caption class="visually-hidden">Daftar permohonan surat</caption>
              <thead><tr><th scope="col">Kode lacak</th><th scope="col">Pemohon</th><th scope="col">Jenis</th><th scope="col">Diajukan</th><th scope="col">Status / nomor surat</th></tr></thead>
              <tbody id="rows"></tbody></table></div>
            <div id="empty"></div><div id="pager"></div>
          </div>
          <aside class="card split-detail" id="preview" aria-live="polite" aria-label="Ringkasan permohonan terpilih"></aside>
        </div>
        <div id="citizen-view" hidden><div class="row g-3" id="cards"></div><div id="citizen-pager"></div></div>
      </div>""", "requests")

# ---------------------------------------------------------------- request detail
page("app/request.html", "Detail Permohonan", band("Detail permohonan", "Memuat…", "", '<div class="d-flex flex-wrap gap-2" id="actions"></div>', h1_id="req-title", lead_id="req-sub",
     crumb='<nav aria-label="breadcrumb"><ol class="breadcrumb"><li class="breadcrumb-item"><a href="/app/requests.html" id="crumb-list">Permohonan</a></li><li class="breadcrumb-item active" aria-current="page" id="crumb">Detail</li></ol></nav>') + f"""
      <div class="container-app page-body"><div id="detail-body">{SPINNER}</div></div>""", "request", """
    <div class="modal fade" id="note-modal" tabindex="-1" aria-labelledby="note-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content" id="note-form" novalidate>
          <div class="modal-header"><h2 class="modal-title fs-5" id="note-title">Catatan</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
          <div class="modal-body">
            <p class="small text-muted" id="note-help"></p>
            <label class="form-label" for="note">Catatan <span id="note-required" class="req">*</span></label>
            <textarea class="form-control" id="note" name="note" rows="4" maxlength="500" aria-describedby="note-help"></textarea>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="note-submit">Simpan</button></div>
        </form>
      </div>
    </div>""")

# ---------------------------------------------------------------- outgoing-letter register
page("app/register.html", "Buku Agenda", band("Surat keluar", "Buku agenda surat keluar", "Semua surat yang sudah bernomor, urut dari yang terbaru. Nomor terbit saat kepala desa menandatangani.",
     '<button type="button" class="btn btn-primary" id="export"><i class="bi bi-file-earmark-spreadsheet me-1" aria-hidden="true"></i>Ekspor Excel</button>') + """
      <div class="container-app page-body">
        <div class="card mb-3"><div class="card-body">
          <form id="filters" class="row g-2 align-items-end" aria-label="Saring buku agenda">
            <div class="col-6 col-md-3"><label class="form-label" for="f-year">Tahun</label><select class="form-select" id="f-year" name="year"></select></div>
            <div class="col-6 col-md-3"><label class="form-label" for="f-month">Bulan</label><select class="form-select" id="f-month" name="month"></select></div>
            <div class="col-md-4"><label class="form-label" for="f-type">Jenis surat</label><select class="form-select" id="f-type" name="letter_type_id"></select></div>
            <div class="col-md-2"><button type="reset" class="btn btn-light w-100">Reset</button></div>
          </form>
        </div></div>
        <div class="card">
          <div class="table-responsive"><table class="table table-stack">
            <caption class="visually-hidden">Buku agenda surat keluar</caption>
            <thead><tr><th scope="col">Nomor surat</th><th scope="col">Tanggal</th><th scope="col">Jenis</th><th scope="col">Pemohon</th><th scope="col">Keperluan</th><th scope="col">Penandatangan</th></tr></thead>
            <tbody id="rows"></tbody></table></div>
          <div id="empty"></div><div id="pager"></div>
        </div>
      </div>""", "register")

# ---------------------------------------------------------------- letter types (admin)
page("app/letter-types.html", "Jenis Surat", band("Pengaturan layanan", "Jenis surat", "Ubah nama, persyaratan, dan isi surat. Surat yang sudah ditandatangani tidak ikut berubah.") + f"""
      <div class="container-app page-body"><div class="row g-3" id="types">{SPINNER}</div></div>""", "letter-types", """
    <div class="modal fade" id="type-modal" tabindex="-1" aria-labelledby="type-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered modal-lg">
        <form class="modal-content" id="type-form" novalidate>
          <div class="modal-header"><h2 class="modal-title fs-5" id="type-title">Jenis surat</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
          <div class="modal-body">
            <div class="mb-3"><label class="form-label" for="t-name">Nama *</label><input class="form-control" id="t-name" name="name" required maxlength="100" /></div>
            <div class="mb-3"><label class="form-label" for="t-description">Kegunaan *</label><input class="form-control" id="t-description" name="description" required maxlength="300" /></div>
            <div class="mb-3"><label class="form-label" for="t-requirements">Persyaratan *</label><textarea class="form-control" id="t-requirements" name="requirements" rows="2" required maxlength="500"></textarea></div>
            <div class="mb-3"><label class="form-label" for="t-body">Isi surat *</label><textarea class="form-control" id="t-body" name="body_template" rows="5" required maxlength="1500" aria-describedby="t-body-help"></textarea>
              <div class="form-text" id="t-body-help"></div></div>
            <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="t-active" name="is_active" /><label class="form-check-label" for="t-active">Bisa diajukan warga</label></div>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="type-submit">Simpan</button></div>
        </form>
      </div>
    </div>""")

# ---------------------------------------------------------------- users (admin)
page("app/users.html", "Akun Pengguna", band("Administrasi", "Akun pengguna", "Kelola akun administrator, operator, kepala desa, dan warga.",
     '<button class="btn btn-primary" id="add"><i class="bi bi-person-plus me-1" aria-hidden="true"></i>Tambah akun</button>') + """
      <div class="container-app page-body">
        <div class="card mb-3"><div class="card-body">
          <form id="filters" class="row g-2 align-items-end" role="search" aria-label="Saring akun">
            <div class="col-md-6"><label class="form-label" for="f-q">Cari nama / email</label><input type="search" class="form-control" id="f-q" name="q" maxlength="100" /></div>
            <div class="col-md-4"><label class="form-label" for="f-role">Peran</label><select class="form-select" id="f-role" name="role"></select></div>
          </form>
        </div></div>
        <div class="card">
          <div class="table-responsive"><table class="table table-hover table-stack">
            <thead><tr><th>Nama</th><th>Peran</th><th>Status</th><th>Login terakhir</th><th class="text-end">Aksi</th></tr></thead>
            <tbody id="rows"></tbody></table></div>
          <div id="empty"></div><div id="pager"></div>
        </div>
      </div>""", "users", """
    <div class="modal fade" id="user-modal" tabindex="-1" aria-labelledby="user-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content" id="user-form" novalidate>
          <div class="modal-header"><h2 class="modal-title fs-5" id="user-title">Akun</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
          <div class="modal-body">
            <div class="mb-3"><label class="form-label" for="u-name">Nama *</label><input class="form-control" id="u-name" name="name" required maxlength="100" /></div>
            <div class="mb-3"><label class="form-label" for="u-email">Email *</label><input type="email" class="form-control" id="u-email" name="email" required maxlength="150" /></div>
            <div class="mb-3"><label class="form-label" for="u-role">Peran *</label><select class="form-select" id="u-role" name="role" required></select></div>
            <div class="mb-3"><label class="form-label" for="u-password">Kata sandi <span id="pw-required">*</span></label>
              <input type="password" class="form-control" id="u-password" name="password" autocomplete="new-password" maxlength="100" aria-describedby="pw-help" />
              <div class="form-text" id="pw-help">Minimal 8 karakter, mengandung huruf dan angka.</div></div>
            <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="u-active" name="is_active" checked /><label class="form-check-label" for="u-active">Akun aktif</label></div>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="user-submit">Simpan</button></div>
        </form>
      </div>
    </div>""")

# ---------------------------------------------------------------- activity log (admin)
page("app/activity.html", "Log Aktivitas", band("Administrasi", "Log aktivitas", "Jejak audit: siapa melakukan apa dan kapan. Log tidak dapat diubah dari aplikasi.") + """
      <div class="container-app page-body">
        <div class="card mb-3"><div class="card-body">
          <form id="filters" class="row g-2 align-items-end" role="search" aria-label="Saring log">
            <div class="col-md-4"><label class="form-label" for="f-q">Cari deskripsi / pengguna</label><input type="search" class="form-control" id="f-q" name="q" maxlength="100" /></div>
            <div class="col-md-3"><label class="form-label" for="f-action">Aksi</label><select class="form-select" id="f-action" name="action"></select></div>
            <div class="col-6 col-md-2"><label class="form-label" for="f-from">Dari</label><input type="date" class="form-control" id="f-from" name="from" /></div>
            <div class="col-6 col-md-2"><label class="form-label" for="f-to">Sampai</label><input type="date" class="form-control" id="f-to" name="to" /></div>
            <div class="col-md-1"><button type="reset" class="btn btn-light w-100">Reset</button></div>
          </form>
        </div></div>
        <div class="card">
          <div class="table-responsive"><table class="table table-stack">
            <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Deskripsi</th><th>IP</th></tr></thead>
            <tbody id="rows"></tbody></table></div>
          <div id="empty"></div><div id="pager"></div>
        </div>
      </div>""", "activity")

# ---------------------------------------------------------------- account
page("app/account.html", "Akun Saya", band("Akun", "Akun saya", "Informasi akun dan penggantian kata sandi.", '<button type="button" class="btn btn-light" id="demo-reset" hidden><i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>Pulihkan data demo</button>') + """
      <div class="container-app page-body"><div class="row g-3">
        <div class="col-lg-5"><div class="card h-100"><div class="card-header"><i class="bi bi-person-badge" aria-hidden="true"></i>Informasi akun</div><div class="card-body"><dl class="dl-grid" id="account-info"></dl></div></div></div>
        <div class="col-lg-7"><form class="card" id="password-form" novalidate>
          <div class="card-header"><i class="bi bi-shield-lock" aria-hidden="true"></i>Ganti kata sandi</div>
          <div class="card-body">
            <div class="alert alert-note small"><i class="bi bi-info-circle me-1" aria-hidden="true"></i>Akun demo dipakai bersama, jadi kata sandinya tidak bisa diganti di demo publik.</div>
            <div class="mb-3"><label class="form-label" for="current_password">Kata sandi saat ini *</label><input type="password" class="form-control" id="current_password" name="current_password" autocomplete="current-password" required /></div>
            <div class="mb-3"><label class="form-label" for="password">Kata sandi baru *</label><input type="password" class="form-control" id="password" name="password" autocomplete="new-password" required minlength="8" maxlength="100" aria-describedby="password-help" /><div class="form-text" id="password-help">Minimal 8 karakter, mengandung huruf dan angka. Sesi di perangkat lain akan diakhiri.</div></div>
            <div><label class="form-label" for="password_confirmation">Ulangi kata sandi baru *</label><input type="password" class="form-control" id="password_confirmation" name="password_confirmation" autocomplete="new-password" required /></div>
          </div>
          <div class="card-footer bg-transparent text-end"><button type="submit" class="btn btn-primary" id="password-submit">Simpan kata sandi</button></div>
        </form></div>
      </div></div>""", "account")

# ---------------------------------------------------------------- site appearance (admin, browser-only)
page("app/site.html", "Tampilan Situs", band("Administrasi", "Tampilan situs", "Ganti gambar dan teks di beranda serta halaman masuk.",
     '<a class="btn btn-light" href="/"><i class="bi bi-eye me-1" aria-hidden="true"></i>Lihat beranda</a><button type="button" class="btn btn-light" id="reset-site"><i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>Kembalikan ke bawaan</button>') + f"""
      <div class="container-app page-body">
        <div class="alert alert-note small" role="note"><i class="bi bi-info-circle me-1" aria-hidden="true"></i>Perubahan di halaman ini hanya tersimpan di browser Anda. Pengunjung lain tetap melihat tampilan bawaan.</div>
        <div class="row g-3">
          <div class="col-lg-6"><div class="card h-100">
            <div class="card-header"><i class="bi bi-image" aria-hidden="true"></i>Gambar beranda &amp; halaman masuk</div>
            <div class="card-body">
              <img class="preview-img rounded-3 mb-3" id="banner-preview" src="/img/sawah.webp" alt="Pratinjau gambar" width="800" height="450" />
              <div class="dropzone" id="banner-drop">
                <i class="bi bi-cloud-arrow-up fs-2 d-block mb-1" aria-hidden="true"></i>
                <p class="mb-3">Seret gambar ke sini, atau pilih dari perangkat Anda.</p>
                <div class="text-start mx-auto" style="max-width: 26rem">
                  <label class="form-label" for="banner-file">Pilih gambar</label>
                  <input class="form-control" type="file" id="banner-file" name="banner" accept="image/jpeg,image/png,image/webp" aria-describedby="banner-file-help banner-file-error" />
                  <div class="invalid-feedback" id="banner-file-error"></div>
                  <div class="form-text" id="banner-file-help">JPG, PNG, atau WebP, maksimal 2 MB.</div>
                </div>
              </div>
            </div>
          </div></div>
          <div class="col-lg-6"><form class="card h-100" id="text-form" novalidate>
            <div class="card-header"><i class="bi bi-fonts" aria-hidden="true"></i>Teks</div>
            <div class="card-body">
              <div class="label-caps mb-2">Beranda</div>
              <div class="mb-3"><label class="form-label" for="hero_title">Judul</label><input class="form-control" id="hero_title" name="hero_title" placeholder="{HERO_TITLE}" aria-describedby="text-help" /></div>
              <div class="mb-3"><label class="form-label" for="hero_text">Keterangan</label><textarea class="form-control" id="hero_text" name="hero_text" rows="3" placeholder="{HERO_TEXT}" aria-describedby="text-help"></textarea></div>
              <div class="label-caps mb-2">Halaman masuk</div>
              <div class="mb-3"><label class="form-label" for="auth_title">Judul</label><input class="form-control" id="auth_title" name="auth_title" placeholder="{AUTH_TITLE}" aria-describedby="text-help" /></div>
              <div class="mb-3"><label class="form-label" for="auth_text">Keterangan</label><textarea class="form-control" id="auth_text" name="auth_text" rows="3" placeholder="{AUTH_TEXT}" aria-describedby="text-help"></textarea></div>
              <div class="form-text" id="text-help">Biarkan kosong untuk memakai teks bawaan.</div>
            </div>
            <div class="card-footer bg-transparent text-end"><button type="submit" class="btn btn-primary" id="text-submit">Simpan teks</button></div>
          </form></div>
        </div>
      </div>""", "site")
print("pages written")
