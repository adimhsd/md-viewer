# MD Viewer

Pembaca dan editor **Markdown** cepat bergaya **Ubuntu Yaru** dengan dukungan mode gelap/terang, daftar isi otomatis, pratinjau langsung, serta ekspor dokumen.

## Fitur

- **Tema Ubuntu Yaru (Gelap & Terang):** Mode gelap sebagai bawaan dengan tombol ganti tema ikon di bilah atas tanpa kedipan awal.
- **Mode Tampilan Fleksibel:** *Split*, *Editor*, dan *Pratinjau* dengan sinkronisasi judul tab dinamis.
- **Daftar Isi Otomatis:** Navigasi cepat ke setiap judul dokumen lengkap dengan penanda posisi baca aktif.
- **Buka & Seret Berkas:** Mendukung format `.md`, `.markdown`, dan `.txt` langsung dari perangkat.
- **Ekspor & Cetak:** Unduh sebagai `.md`, `.html` mandiri, salin teks, atau cetak/simpan sebagai PDF.
- **Penyimpanan Lokal Otomatis:** Draf dan nama berkas tersimpan otomatis di peramban.
- **Keamanan Konten:** HTML hasil pratinjau disanitasi sebelum ditampilkan ke halaman.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Untuk build dan menjalankan server produksi:

```bash
npm run build
npm start
```

Server berjalan di `http://localhost:8080` dengan endpoint pemeriksaan kesehatan di `/healthz`.

## Menjalankan dengan Docker

```bash
docker build -t md-viewer .
docker run --rm -p 8080:8080 md-viewer
```

## Deploy ke Google Cloud Run

1. Masuk ke akun Google Cloud tujuan:

   ```bash
   gcloud auth login
   ```

2. Buat atau pilih proyek GCP, pastikan billing aktif, dan aktifkan layanan yang diperlukan (`run.googleapis.com`, `cloudbuild.googleapis.com`, `artifactregistry.googleapis.com`).

3. Deploy langsung dari repositori ini:

   ```bash
   gcloud run deploy md-viewer \
     --source . \
     --project=<PROJECT_ID> \
     --region=asia-southeast2 \
     --allow-unauthenticated \
     --quiet
   ```

---

dev by: [adi-muhamad.my.id](https://adi-muhamad.my.id)
