# Tabel Statistik BPS

Dokumen ini menjelaskan cara tabel statistik dari API Bolata diparse, dirender, dan
dipaginasi menjadi halaman-halaman B5 yang mengikuti gaya buku statistik BPS.

Kode terkait:

| Berkas | Tanggung jawab |
| --- | --- |
| `src/services/bolataApi.ts` | Fetch katalog/dataset, parse payload menjadi `StatisticalTableBlock` |
| `src/lib/bpsGlossary.ts` | Padanan Indonesia → Inggris untuk judul dan label kolom |
| `src/lib/tablePresets.ts` | Preset visual BPS dan versinya |
| `src/lib/tableUtils.ts` | Alignment kolom, format angka, transform rules |
| `src/store/useEditorStore.ts` | Fragmen halaman, penomoran tabel, migrasi state lama |
| `src/components/canvas/TableCanvasObject.tsx` | Renderer tabel pada kanvas Konva |
| `src/components/table/TableWorkbench.tsx` | Editor tabel (judul, label, baris/kolom) |

## 1. Alur data

```
API Bolata (/api-bolata/apidataset.php)
        │
        ▼
parseBolataDataset()            ← normalisasi judul, kolom, baris, glosarium
        │
        ▼
applyBpsTableTemplate()         ← templateId "bps-standard" + preset visual
        │
        ▼
tableFragments()                ← potong per baris (15) lalu per kolom (3)
        │
        ▼
createTablePages()              ← satu fragmen = satu halaman fisik
        │
        ▼
TableCanvasObject               ← render caption, header, baris, catatan/sumber
```

Model data (`src/types/book.ts`) tetap serializable: tidak ada node Konva, DOM, atau
`File` yang disimpan.

## 2. Preset visual

`BPS_TABLE_PRESENTATION` di `src/lib/tablePresets.ts`:

| Token | Nilai | Kegunaan |
| --- | --- | --- |
| `headerFill` | `#f5821f` | Latar header oranye pekat |
| `columnNumberFill` | `#fbcb9e` | Band nomor kolom oranye muda |
| `columnNumberRuleColor` | `#231f20` | Garis atas/bawah band nomor kolom |
| `alternateRowFill` | `#fdf3e9` | Baris belang krem (mulai baris pertama) |
| `rowLineColor` | `#f6ddc6` | Garis horizontal antar baris |
| `totalFill` | `#f5821f` | Baris total |
| `headerTextColor` / `titleTextColor` | `#231f20` | Teks hitam |
| `captionLabelWidthPt` | `36` | Lebar kolom label `Tabel` / `Table` |
| `tableNumberWidthPt` | `30` | Lebar kolom nomor tabel |
| `titleGapPt` | `19` | Jarak nomor tabel ke judul |
| `subchapterIndentPt` | `44` | Indentasi judul subbab di dalam tabel |
| `fontFamily` | `DOCUMENT_FONT_FAMILY` | `Myriad Pro, Myriad, Segoe UI, Arial` |

Tidak ada garis vertikal pada grid. Lebar kolom dihitung agar kata terpanjang pada
header tidak terpecah, dan tinggi baris mengikuti jumlah baris teks aktual.

### Versi preset

`BPS_TABLE_PRESENTATION_VERSION` (kini `4`) dipakai untuk migrasi sekali jalan:

- `resolveTablePresentation()` mengganti penuh preset lama (tanpa versi) dengan preset
  terkini, tetapi **menghormati** presentasi yang sudah bertanda versi sama.
- Saat proyek dimuat, `upgradeBpsTablePresentation()` memutakhirkan tabel
  `bps-standard` lama: preset, alignment, `maxColsPerPage = 3`, dan posisi tabel yang
  menimpa Subbab.

Naikkan versi hanya bila preset berubah, lalu tambahkan langkah migrasi yang sesuai.

## 3. Paginasi

`tableFragments()` memotong tabel berdasarkan `layoutConfig`:

| Opsi | Default | Arti |
| --- | --- | --- |
| `maxRowsPerPage` | `15` | Baris per halaman |
| `maxColsPerPage` | `3` | Kolom per halaman |
| `fontSizePt` | `8.5` | Ukuran font tabel |
| `formatIndonesianNumber` | `true` | Format `1.234,56` dan `0` → `-` |

Aturan:

1. Potong **baris** lebih dulu, lalu **kolom** dalam tiap kelompok baris.
2. Setiap fragmen menjadi **satu halaman fisik**; tidak pernah ada dua tabel dalam satu
   halaman.
3. Fragmen lanjutan (kolom > 1) **mengulang kolom kunci** (`isStickyKey`, biasanya
   kolom pertama) sebagai acuan.
4. Halaman pertama mempertahankan elemen non-tabel (Subbab, Heading, narasi); tabel
   diletakkan di bawah konten tersebut.
5. `fragment` pada elemen menyimpan `index`, `count`, `rowStart/rowEnd`,
   `columnStart/columnEnd` — cukup untuk merekonstruksi seluruh tabel.

Contoh tabel 5 kolom:

| Halaman | Kolom |
| --- | --- |
| 1 | (1) (2) (3) |
| 2 | (1) diulang + (4) (5) |

## 4. Caption dan footer

**Halaman pertama**

```
Tabel/      1.1.1   Judul Indonesia (tebal)
Table               Judul Inggris (tebal-miring)
```

Label `Tabel` dan `Table` bertumpuk dengan garis bawah; nomor tabel di kolom terpisah;
judul dimulai setelah celah `titleGapPt`.

**Halaman lanjutan**

```
Lanjutan Tabel/ Continued Table 1.1.1
```

Tanpa mengulang caption dan judul penuh.

**Catatan dan sumber** hanya dicetak pada fragmen terakhir, dalam dua kolom: label
`Catatan/Note:` dan `Sumber/Source:` di kiri, isi menjorok ke kanan.

## 5. Bilingual otomatis

API Bolata **tidak menyediakan** `title_en` maupun label Inggris. Karena itu
`src/lib/bpsGlossary.ts` menerjemahkan istilah baku BPS:

- Frasa terpanjang diproses lebih dulu (`jumlah penduduk` sebelum `jumlah`).
- Frasa di awal kalimat otomatis diberi huruf kapital.
- Pola geografis: `di Kabupaten Barru` → `in Barru Regency`, `Kota Makassar` →
  `Makassar City`.
- Label campuran dipecah: `Luas Total Area (km persegi/sq.km)` menjadi
  `Luas` + `Total Area (km²/sq.km)`.
- Satuan dinormalkan (`km persegi` → `km²`, `persen` → `%`, `jiwa` → `people`).

Contoh hasil dataset 358:

| Kolom | Indonesia | Inggris |
| --- | --- | --- |
| 1 | Kecamatan | District |
| 2 | Ibu Kota Kecamatan | Capital of District |
| 3 | Luas | Total Area (km²/sq.km) |
| 4 | Persentase terhadap Luas Kabupate Kota | Percentage of Regency/Municipality Area |
| 5 | Jumlah Pulau | Number of Islands |

Judul: *Luas Daerah dan Jumlah Pulau Menurut Kecamatan di Kabupaten Barru, 2025* →
*Total Area and Number of Islands by District in Barru Regency, 2025*.

**Prioritas nilai:**

1. Terjemahan manual pengguna (Table Workbench) — tidak pernah ditimpa.
2. Field `title_en` / `label_en` dari API, bila ada.
3. Glosarium.

Saat proyek dimuat, `backfillBilingualTableLabels()` hanya mengisi nilai yang kosong
atau masih menyalin teks Indonesia.

### Menambah istilah

Tambahkan pasangan ke `PHRASES` di `src/lib/bpsGlossary.ts` (Indonesia huruf kecil,
Inggris bergaya judul), atau tandai bagian Inggris baru pada `ENGLISH_MARKERS` bila
label campuran perlu dipecah. Terjemahan otomatis bersifat best-effort; pengguna tetap
dapat menyunting per kolom.

## 6. Penomoran tabel

- Nomor tabel diturunkan otomatis: `nomorSubbab.urutan` (mis. `1.1.3`).
- Subbab diambil dari tabel itu sendiri, atau diwarisi dari nomor subbab halaman.
- Tabel tanpa subbab memakai urutan global (`1`, `2`, …).
- Menghapus subbab memakai celah nomor terendah berikutnya; metadata subbab pada tabel
  ikut dibersihkan.
- Nomor kolom `(1)`, `(2)`, … berada pada baris band tersendiri, dihitung ulang setiap
  render dari urutan kolom yang terlihat.

## 7. Batasan saat ini

- Superscript catatan kaki (`Kecamatan ²`, `Kabupaten Barru ¹`) belum otomatis; belum
  ada penanda footnote pada payload API.
- Terjemahan bergantung pada glosarium; istilah di luar kamus tampil apa adanya sampai
  ditambahkan.
- Tabel tetap dirender dengan Konva. Narasi/tabel panjang untuk seluruh buku akan
  memakai engine HTML/CSS print sesuai aturan arsitektur (lihat `AGENTS.md`).
