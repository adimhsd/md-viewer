# MD Viewer

Pembaca dan editor **Markdown** cepat bergaya **Ubuntu Yaru** (`adi-yaru-theme`) dengan pratinjau langsung, daftar isi otomatis, panel *split* yang bisa digeser, dukungan tema gelap/terang, serta tombol ganti bahasa otomatis **IN / ENG**.

## Tampilan Aplikasi

![Tampilan MD Viewer](./docs/screenshot-preview.png)

## Fitur Utama

- **Tema Ubuntu Yaru (Gelap & Terang):**
  - Palet *warm neutral* khas Ubuntu Yaru (tanpa warna *slate* dingin atau hitam murni), aksen Ubuntu Orange (`#e95420`) dan Canonical Aubergine (`#77216f`), serta tipografi `Ubuntu` dan `Ubuntu Mono`.
  - Mode gelap sebagai bawaan lengkap dengan *inline anti-FOUC script* agar tidak berkedip saat halaman pertama kali dibuka.
  - Tombol ikon bulat SVG matahari/bulan yang seragam dengan gaya situs `adi-muhamad.my.id`.
- **Ganti Bahasa Otomatis (IN / ENG):**
  - Tombol ikon bendera bulat di sebelah tombol tema berbasis **Google Translate** untuk menerjemahkan tampilan antara Bahasa Indonesia dan Inggris.
  - Elemen editor mentah (`#md-input`), nama berkas, merek, dan blok kode dilindungi atribut `notranslate` (`translate="no"`) agar kode maupun sintaks Markdown tetap utuh.
  - Banner, tooltip, dan highlight bawaan Google Translate disembunyikan otomatis agar tata letak tetap bersih.
- **Tiga Mode Tampilan & Garis Pemisah Fleksibel:**
  - Mode **Split**, **Editor**, dan **Pratinjau** (otomatis memilih **Pratinjau** pada layar ponsel `<= 768px`) dengan sinkronisasi judul tab dinamis berpemisah *pipe* (`MD Viewer | Split`, `MD Viewer | Editor`, `MD Viewer | Pratinjau`).
  - Pada mode **Split**, garis pemisah antara `#editor-pane` dan `#preview-pane` bisa digeser ke kiri/kanan (mendukung mouse, sentuhan, maupun papan ketik) dalam rentang aman `20%`–`80%`, klik ganda untuk reset `50:50`, dan rasio terakhir tersimpan otomatis di peramban.
- **Daftar Isi Otomatis (*Scrollspy*):**
  - Membentuk navigasi daftar isi secara otomatis dari seluruh judul (`H1`–`H6`) dan menandai bagian yang sedang dibaca saat dokumen digulir (menggunakan CSS `scroll-target-group` dengan fallback `IntersectionObserver`).
- **Produktivitas Penulisan & Baca:**
  - Buka berkas langsung dari perangkat atau seret dan lepaskan (*drag-and-drop*) berkas `.md`, `.markdown`, maupun `.txt`.
  - Tersedia 3 contoh dokumen siap pakai (*Panduan MD Viewer*, *Catatan Rapat Tim*, dan *Dokumentasi Proyek*).
  - Bilah alat format Markdown cepat (Heading, Tebal, Miring, Kode, Blok Kode, Kutipan, Daftar, Daftar Tugas, Tabel, Tautan).
  - Penyorotan sintaks kode lengkap dengan tombol **Salin** pada setiap blok kode.
  - Statistik dokumen *real-time* (jumlah kata, karakter, baris, dan estimasi waktu baca), fitur **Gulir sinkron**, serta penyimpanan draf dan nama berkas otomatis di `localStorage`.
- **Ekspor & Cetak:**
  - Unduh hasil sebagai berkas `.md`, dokumen `.html` mandiri (mengikuti tema aktif), salin teks Markdown, atau cetak/simpan sebagai PDF (`@media print` bersih).
- **Keamanan & Aksesibilitas:**
  - Hasil render HTML disanitasi terlebih dahulu menggunakan native Sanitizer API (`Element.setHTML`) dengan fallback *lazy-loaded* `DOMPurify` ber-allowlist ketat.
  - Dilengkapi `manifest.webmanifest` (PWA), halaman `404` bergaya Ubuntu Yaru, skip-link, dan dukungan navigasi papan ketik.

## Pintasan Papan Ketik

### Di dalam Editor (`#md-input`)

| Pintasan | Aksi |
| --- | --- |
| `Ctrl` + `B` | Tebalkan teks terpilih |
| `Ctrl` + `I` | Miringkan teks terpilih |
| `Ctrl` + `S` | Unduh dokumen sebagai berkas `.md` |
| `Tab` | Tambahkan indentasi 2 spasi |

### Pada Garis Pemisah Panel Split (`#split-resizer`)

| Pintasan / Aksi | Fungsi |
| --- | --- |
| Seret kiri / kanan | Ubah proporsi lebar Editor dan Pratinjau (`20%`–`80%`) |
| `ArrowLeft` / `ArrowRight` | Geser pemisah sebesar `2%` |
| `Shift` + `ArrowLeft` / `ArrowRight` | Geser pemisah sebesar `5%` |
| `Home` / `End` | Atur ke batas `20%` / `80%` |
| Klik ganda / `Enter` / `0` | Kembalikan proporsi ke `50:50` |

## Struktur Proyek

```text
md-viewer/
├── docs/
│   └── screenshot-preview.png   # Tangkapan layar aplikasi untuk README
├── public/
│   ├── favicon.svg              # Ikon emblem Ubuntu Orange & Aubergine
│   └── manifest.webmanifest     # Metadata PWA
├── src/
│   ├── lib/
│   │   ├── samples.js           # Contoh dokumen Markdown Bahasa Indonesia
│   │   └── sanitize.js          # Sanitasi HTML (setHTML + fallback DOMPurify)
│   ├── styles/
│   │   └── yaru.css             # Token warna, tipografi, dan tata letak Yaru
│   └── main.js                  # Logika editor, pratinjau, TOC, resizer, tema & bahasa
├── index.html                   # Halaman utama aplikasi
├── 404.html                     # Halaman tidak ditemukan bertema Yaru
├── server.mjs                   # Server produksi ringan tanpa dependensi npm eksternal
├── vite.config.js               # Konfigurasi build multi-halaman
├── Dockerfile                   # Container multi-stage Node 24 Alpine
├── .gcloudignore                # Filter berkas untuk upload Cloud Run
└── package.json
```

## Menjalankan Secara Lokal

Pastikan **Node.js** sudah terpasang, lalu jalankan:

```bash
npm install
npm run dev
```

Untuk membangun bundel produksi dan menjalankan server lokal:

```bash
npm run build
npm start
```

Server berjalan di `http://localhost:8080` dengan beberapa endpoint utama:
- `/` — Aplikasi utama MD Viewer
- `/health` & `/healthz` — Endpoint pemeriksaan kesehatan (`200 {"status":"ok"}`; gunakan `/health` di Google Cloud Run karena `/healthz` direservasi oleh Google Frontend)
- Jalur lain yang tidak tersedia mengembalikan status `404` dengan halaman `404.html`

## Menjalankan dengan Docker

```bash
docker build -t md-viewer .
docker run --rm -p 8080:8080 md-viewer
```

## Deploy ke Google Cloud Run

### Opsi A — Proyek Standar (dengan Billing Aktif)

1. Masuk ke akun Google Cloud tujuan:

   ```bash
   gcloud auth login
   ```

2. Buat atau pilih proyek GCP, pastikan billing aktif, dan aktifkan API yang diperlukan (`run.googleapis.com`, `cloudbuild.googleapis.com`, `artifactregistry.googleapis.com`).

3. Deploy langsung dari sumber:

   ```bash
   gcloud run deploy md-viewer \
     --source . \
     --project=<PROJECT_ID> \
     --region=asia-southeast2 \
     --allow-unauthenticated \
     --quiet
   ```

### Opsi B — Proyek Starter Tier (Antigravity Mobile / Remote Cloud)

Pada proyek Starter Tier (`google/system:managedBy/GCP-SaaS`), jalankan build terlebih dahulu lalu deploy tanpa Cloud Build server-side (`.gcloudignore` sudah mengecualikan `node_modules/` dan `docs/` sambil menyertakan `dist/`):

```bash
npm ci
npm run build

gcloud alpha run deploy md-viewer \
  --project=<PROJECT_ID> \
  --source . \
  --no-build \
  --base-image=nodejs24 \
  --run-upload \
  --region=asia-east1 \
  --allow-unauthenticated \
  --max=1 \
  --no-cpu-boost \
  --quiet
```

*(Jika `nodejs24` belum tersedia di region target, gunakan `--base-image=nodejs22`.)*

Untuk memetakan domain custom `.cloud.run` (mis. `md-viewer.cloud.run`):

```bash
gcloud alpha run domain-mappings create \
  --service=md-viewer \
  --domain=md-viewer.cloud.run \
  --project=<PROJECT_ID> \
  --region=asia-east1 \
  --quiet
```

> Catatan: Terjemahan otomatis tombol **IN / ENG** memerlukan akses internet ke `translate.google.com`.

---

dev by: [adi-muhamad.my.id](https://adi-muhamad.my.id)
