# PRD: Automated Statistical Book Publishing Studio

## 1. Visi dan Ruang Lingkup

Mengembangkan inbook menjadi *Template-Driven Automated Publishing Engine* untuk
publikasi statistik tahunan seperti *Daerah Dalam Angka*. Pengguna menyusun template
sekali; parameter wilayah/tahun dan respons API mengisi tabel, narasi, grafik, serta
metadata sebelum sistem mengalirkan konten, menghitung halaman, membuat daftar isi, dan
menghasilkan PDF siap cetak.

Produk memakai dua mode yang saling melengkapi:

- **Mode Buku & Tabel:** konten terstruktur, teks bilingual, impor tabel, preview
  pagination dan daftar otomatis.
- **Mode Desain Visual:** kanvas Konva untuk kover, pembatas bab, dan infografis;
  bukan untuk merender ratusan halaman tabel sebagai bitmap.

Implementasi editor saat ini adalah prototipe kanvas B5 dengan navigasi halaman
terpadu dan Parent/Master Pages. Mesin alur buku, pagination, impor Excel, dan PDF B5
belum tersedia.

## 2. Format Buku dan Model Data

- **Ukuran halaman:** 176 × 250 mm (B5 ISO).
- **Margin awal:** atas 20 mm, bawah 20 mm, dalam 22 mm, luar 18 mm.
- **Penomoran:** front matter memakai angka Romawi kecil; body matter memakai angka
  Arab. Halaman tanpa folio dan pergantian master halaman dapat dikonfigurasi.
- **Navigasi:** satu daftar `Pages` menyatukan urutan fisik halaman; `Master Pages`
  dikelola terpisah dan dapat diedit, diterapkan per halaman, serta diwariskan sebagai
  layer terkunci.
- **Tabel API:** dataset Bolata diparsing ke `StatisticalTableBlock`, dirapikan di
  Table Workbench, dan disimpan bersama transform rules agar sinkronisasi ulang tidak
  menghapus urutan, label, visibilitas, atau format yang telah diedit.
- **Presentasi tabel BPS:** tabel standar memakai heading subbab, judul bilingual,
  header oranye, baris belang, font Myriad Pro/fallback, serta garis horizontal tanpa
  garis vertikal.
- **Penomoran dan TOC:** nomor tabel otomatis mengikuti subbab dan urutan tabel;
  nomor kolom tampil pada baris header sendiri; Daftar Tabel dibangun dari halaman
  aktual dan dapat digunakan untuk navigasi.
- **Template halaman:** tersedia `Blank`, `Tabel`, dan `Subbab + Tabel`. Satu halaman
  utama memuat satu tabel; pemotongan baris/kolom hanya membuat halaman lanjutan.
- **Komposisi halaman:** halaman baru dimulai kosong dan disusun lewat palet blok
  drag-and-drop (`Judul Bab`, `Subbab`, `Heading`, `Subjudul`, `Teks`, `Tabel`);
  komposisi ini menjadi sumber TOC dan outline.
- **Interaksi palet:** setiap blok dapat diseret ke posisi kanvas atau diklik untuk
  ditambahkan ke posisi default; slot tabel tidak menghasilkan entri TOC sebelum
  dataset dipilih.
- **Tipografi dan modularitas:** font dokumen default adalah Myriad Pro dengan
  fallback; renderer tabel, palet blok, dan komposisi kanvas dipisah sebagai komponen
  agar alur edit tetap terkelola.
- **Pemisahan tanggung jawab:** panel Pages/Master, palet blok, TOC, Outline, dan
  Layers adalah komponen mandiri; renderer tabel tidak berada dalam wrapper objek
  kanvas umum.
- **Layout subbab:** blok Subbab memakai dua baris; nomor dan judul Indonesia berada
  pada baris pertama, judul Inggris sejajar dengan judul Indonesia pada baris kedua.
- **Slot tabel kosong:** tabel baru menampilkan judul bilingual, header BPS, nomor
  kolom, dan baris kosong; pengguna dapat mengisi lewat API atau Workbench manual.
  Satu halaman utama hanya memuat satu tabel, dan state lama dinormalisasi otomatis.
- **Keterikatan subbab:** placeholder tabel tidak menggambar ulang Subbab yang sudah
  ada pada halaman; metadata subbab dibersihkan saat blok Subbab dihapus dan nomor
  berikutnya memakai celah terendah.
- **Outline dan penghapusan:** panel Outline menampilkan `Bab → Subbab → Tabel`;
  halaman dapat dihapus dari menu konteks, termasuk semua fragmen tabel yang
  terhubung.
- **Auto-save:** perubahan halaman, master, dan tabel disimpan lokal secara otomatis
  agar subbab dan transform rules tetap tersedia setelah reload.
- **Bahasa:** judul, subjudul, narasi, tabel, grafik, catatan, dan sumber mendukung
  pasangan Indonesia/Inggris.
- **Template proyek:** `StatisticalBookTemplate` JSON berversi dengan konfigurasi API,
  parameter global, metadata, aturan folio, master pages, cover, bab, slot tabel, dan
  binding visual.
- **Slot data:** tabel menyimpan binding endpoint, parameter, styling, dan cache payload;
  angka aktual datang dari API, bukan disalin ke template sebagai konten tetap.
- **Variabel narasi:** teks mendukung placeholder seperti `{{region_name}}` dan
  `{{year}}`; resolver mengisi nilai dari parameter dan payload API.
- **Unit:** format dan margin halaman buku disimpan dalam mm. Koordinat objek visual
  menggunakan pt pada 72 DPI; konversi harus eksplisit (`pt = mm × 72 / 25.4`).

Kontrak template TypeScript berada di [src/types/book.ts](./src/types/book.ts), termasuk
`ApiDataSourceConfig`, `TableTemplateSlot`, `ApiTablePayload`, dan
`StatisticalBookTemplate`. Node Konva berupa union bertipe, tanpa `any`. Tipe kompilasi
tidak menggantikan validasi runtime saat template JSON diimpor.

## 3. Prinsip Arsitektur

1. **Data-driven publishing:** bab, narasi, tabel, dan grafik disimpan sebagai data,
   tidak digambar satu per satu sebagai objek kanvas.
2. **API-bound templates:** parameter global dapat diganti untuk mengisi ulang template;
   setiap slot hanya mengambil endpoint yang didefinisikan pengguna.
3. **Auto-layout terpisah dari editor visual:** gunakan mesin HTML/CSS print seperti
   Paged.js atau Typst untuk aliran teks/tabel; Konva hanya untuk kover, pembatas bab,
   dan komposisi infografis.
4. **Vektor dan teks selektabel:** PDF final tidak boleh merasterisasi seluruh halaman
   buku. Halaman visual boleh mengandung aset gambar, tetapi teks dan tabel isi tetap
   berupa teks/vektor.
5. **Pagination menjadi sumber kebenaran:** TOC, daftar tabel, dan daftar gambar membaca
   anchor halaman hasil layout, bukan perkiraan nomor halaman manual.
6. **Tidak ada update state per frame:** aturan two-tier state Konva tetap berlaku
   sebagaimana [AGENTS.md](./AGENTS.md).
7. **Kredensial tidak disimpan di template:** hanya simpan `credentialRef`; token mentah
   harus diambil dari penyimpanan lokal aman saat request.
8. **Fetch tervalidasi:** payload API/JSON harus diperiksa sebelum masuk ke layout;
   kegagalan harus ditampilkan, tidak disamarkan.

## 4. Modul dan Kriteria Penerimaan

### Modul A — Project dan Master Page Manager

- Kelola judul publikasi, wilayah, tahun, volume, ISSN/ISBN, nomor publikasi, dan
  metadata katalog.
- Konfigurasi base URL, parameter global, serta referensi kredensial API lokal.
- Sediakan Parent/Master Pages `[None]`, `A-Romawi`, `B-Isi-Buku` (genap/ganjil),
  dan `C-Pembatas`; semua halaman buku muncul dalam satu urutan navigasi yang dapat
  dipilih.
- Header genap mengambil judul publikasi bilingual; header ganjil mengambil judul bab
  aktif; footer mengikuti aturan nomor halaman.

**Kriteria selesai:** template tersimpan sebagai JSON berversi tanpa secret mentah;
parameter dapat diganti untuk penerbitan ulang; format B5 dan margin
terkonfigurasi; front matter menghasilkan folio Romawi, body matter Arab; master
header/footer dapat disembunyikan pada cover dan pembatas; halaman yang dipilih
menampilkan master dan konten lokal yang sesuai.

### Modul B — Visual Designer (Konva)

- Pertahankan editor kanvas untuk kover depan/belakang dan pembatas Bab I–XIII.
- Buat widget grafik berbasis data untuk bar, donut, dan piramida.
- Binding endpoint/value path pada teks dan grafik visual.
- Gunakan ukuran visual sesuai format buku dan konversi unit yang eksplisit.

**Kriteria selesai:** halaman visual bisa diedit, disimpan sebagai elemen JSON, dan
dirender pada ukuran cetak tanpa memengaruhi pagination konten utama.

### Modul C — Narasi Bilingual dan Tabel Statistik

- Tampilkan narasi Indonesia dan Inggris dalam dua kolom yang berpasangan dan mengalir
  ke halaman berikutnya.
- Isi `TableTemplateSlot` dari endpoint REST dan petakan payload API ke nomor tabel,
  judul bilingual, kolom, baris, catatan, dan sumber. Importer Excel/CSV dapat ditambahkan
  sebagai sumber alternatif.
- Gunakan `TableWorkbench` untuk mengedit sel/header, mengatur urutan baris/kolom,
  mengelompokkan header, menyembunyikan kolom, menandai baris total, dan mengatur
  batas baris/kolom per halaman.
- Deteksi kebutuhan split otomatis untuk tabel panjang (baris) dan lebar (kolom).
- Pada halaman sambungan tampilkan `Lanjutan Tabel / Continued Table` beserta nomor
  tabel dan ulangi header serta kolom kunci yang dipilih.
- Letakkan catatan dan sumber setelah fragmen tabel terakhir saja.

**Kriteria selesai:** tabel mempertahankan data dan urutan kolom; split tidak
menghilangkan atau menggandakan baris; setiap fragmen memiliki konteks tabel; catatan
dan sumber hanya tampil sekali pada akhir tabel; transform rules tetap berlaku setelah
fetch ulang.

### Modul D — TOC dan PDF Compiler

- Buat Daftar Isi, Daftar Tabel, dan Daftar Gambar secara otomatis.
- Susun konten, halaman visual, dan folio menjadi satu dokumen PDF B5 siap cetak.

**Kriteria selesai:** nomor daftar cocok dengan pagination aktual; PDF berukuran
176 × 250 mm; teks isi dapat dipilih/disalin; elemen kanvas non-cetak tidak muncul.

## 5. Batasan dan Keputusan Teknis

- Stack aplikasi tetap React 19, TypeScript 7, Vite 8, Zustand 5, Konva 10,
  `react-konva` 19, dan Tailwind CSS v4.
- SheetJS (`xlsx`) adalah kandidat importer; Paged.js atau Typst adalah kandidat
  pagination; Playwright/Chromium adalah kandidat compiler PDF; Chart.js atau Recharts
  adalah kandidat widget grafik.
- Pilihan engine dan dependensi baru ditunda sampai proof of concept membuktikan
  pagination bilingual, pemotongan tabel lebar/panjang, running header, dan anchor TOC.
- `react-resizable-panels` tetap pada v2.1.7 sampai ada kebutuhan migrasi terpisah.
- Jangan mengubah prototipe kanvas B5 menjadi renderer untuk seluruh isi buku.

## 6. Kebutuhan Nonfungsional

- Preview dokumen panjang harus dapat diperbarui tanpa menggambar semua halaman melalui
  Konva.
- Layout harus konsisten pada preview dan PDF; ukuran, folio, header, serta posisi
  tabel harus dapat diuji deterministik.
- Interaksi kanvas mengikuti aturan two-tier state untuk menjaga responsivitas.
- Perubahan harus lolos `npm run build` dan `npm run lint`; fitur layout harus diuji
  terhadap kriteria penerimaan sebelum dinyatakan selesai.

