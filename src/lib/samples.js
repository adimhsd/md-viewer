export const SAMPLES = {
  panduan: {
    filename: 'panduan-md-viewer.md',
    content: `# Selamat Datang di MD Viewer

Ruang baca dan editor **Markdown** cepat dengan pratinjau langsung, daftar isi otomatis, serta nuansa hangat **Ubuntu Yaru** (mode gelap dan terang).

> **Tip cepat:** Seret dan lepaskan berkas \`.md\`, \`.markdown\`, atau \`.txt\` langsung ke jendela ini untuk membukanya seketika.

## Fitur Utama

- **Pratinjau seketika:** Setiap perubahan teks langsung dirender di panel pratinjau.
- **Mode tampilan fleksibel:** Pilih *Split*, *Editor*, atau *Pratinjau* sesuai kebutuhan Anda.
- **Daftar isi otomatis:** Navigasi cepat ke setiap judul dengan penanda bagian aktif saat menggulir.
- **Tersimpan otomatis:** Draf dokumen disimpan secara lokal di peramban Anda.
- **Ekspor mudah:** Unduh hasil sebagai \`.md\`, \`.html\` mandiri, atau cetak ke PDF.

## Pintasan Papan Ketik

| Pintasan | Aksi |
| --- | --- |
| <kbd>Ctrl</kbd> + <kbd>B</kbd> | Tebalkan teks terpilih |
| <kbd>Ctrl</kbd> + <kbd>I</kbd> | Miringkan teks terpilih |
| <kbd>Tab</kbd> | Tambah indentasi 2 spasi |
| <kbd>Ctrl</kbd> + <kbd>S</kbd> | Unduh berkas Markdown (\`.md\`) |

## Contoh Blok Kode

\`\`\`javascript
function sapaPengguna(nama) {
  const waktu = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit'
  });
  return \`Halo, \${nama}! Selamat berkarya pukul \${waktu}.\`;
}

console.log(sapaPengguna('Adi'));
\`\`\`

## Daftar Tugas Harian

- [x] Buka dokumen panduan ini
- [x] Coba tombol ganti tema di pojok kanan atas
- [ ] Tulis atau buka berkas Markdown Anda sendiri
- [ ] Ekspor hasil ke HTML atau cetak sebagai PDF

<details>
<summary>Catatan Keamanan Pratinjau</summary>

Seluruh isi dokumen dibersihkan terlebih dahulu sebelum ditampilkan sehingga skrip berbahaya atau atribut tidak aman otomatis disaring.

</details>

---

Butuh tautan referensi? Kunjungi [adi-muhamad.my.id](https://adi-muhamad.my.id) atau mulai sunting dokumen ini langsung dari panel kiri.`
  },

  rapat: {
    filename: 'catatan-rapat-tim.md',
    content: `# Catatan Rapat Mingguan Produk

**Tanggal:** 29 Desember 2026  
**Peserta:** Tim Produk, Desain, dan Pengembang  
**Status:** Disetujui

## Agenda Pembahasan

1. Evaluasi rilis fitur pratinjau dokumen terbaru.
2. Peninjauan umpan balik kenyamanan baca pada layar ponsel.
3. Perencanaan target sprint minggu depan.

## Ringkasan Keputusan

> Fokus utama bulan depan adalah meningkatkan keterbacaan dokumen panjang dan mempercepat alur ekspor laporan ke format siap cetak.

| Area | Target | Penanggung Jawab | Tenggat |
| --- | --- | --- | --- |
| Tampilan Ponsel | Rapikan spasi dan navigasi atas | Desain | 3 Jan 2027 |
| Daftar Isi | Penanda posisi baca otomatis | Pengembang | 5 Jan 2027 |
| Dokumentasi | Perbarui panduan pengguna baru | Produk | 7 Jan 2027 |

## Tindak Lanjut

- [x] Bagikan notulen rapat ke seluruh tim
- [ ] Kumpulkan 5 contoh dokumen panjang untuk uji baca
- [ ] Jadwalkan sesi uji coba pada Jumat pukul 14.00 WIB`
  },

  readme: {
    filename: 'README.md',
    content: `# Nama Proyek Anda

Deskripsi singkat mengenai tujuan aplikasi, manfaat utama, dan siapa penggunanya.

## Mulai Cepat

\`\`\`bash
npm install
npm run dev
\`\`\`

## Struktur Berkas

\`\`\`text
proyek/
├── index.html
├── src/
│   ├── main.js
│   └── styles/
└── README.md
\`\`\`

## Fitur Unggulan

- Antarmuka bersih dan nyaman dibaca di desktop maupun ponsel.
- Dukungan penuh untuk tabel, daftar tugas, kutipan, dan penyorotan kode.
- Siap dicetak atau dibagikan sebagai dokumen HTML mandiri.

## Lisensi

Hak cipta © 2026. Bebas disesuaikan untuk kebutuhan internal maupun publik.`
  }
};
