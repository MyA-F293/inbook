# inbook

Editor dokumen di browser ala InDesign, dibangun dengan **React + TypeScript + Vite**,
**Konva / react-konva** untuk kanvas, **Zustand** untuk state dokumen, dan
**Tailwind CSS + Radix UI (pola shadcn/ui) + Lucide** untuk antarmuka.

Fondasi saat ini adalah editor kanvas B5 BPS satu halaman. Arah pengembangan produk adalah
studio penerbitan buku statistik berbasis template/API: tabel dan variabel narasi diisi
dari sumber data, sedangkan kanvas visual dipakai untuk kover, pembatas bab, dan
infografis. Lihat
[`PRD.md`](./PRD.md) dan [`PROGRESS.md`](./PROGRESS.md) untuk arsitektur dan statusnya.

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + build produksi
npm run lint
```

## Dokumentasi

Indeks lengkap: [`docs/README.md`](./docs/README.md).

- [`docs/pengembangan-lokal.md`](./docs/pengembangan-lokal.md) — prasyarat, proxy
  Bolata, auto-save `localStorage`, reset data, verifikasi, dan troubleshooting.
- [`docs/antarmuka-editor.md`](./docs/antarmuka-editor.md) — tata letak UI, rail panel,
  navigasi kanvas (scroll = pindah halaman), dan pintasan.
- [`docs/tabel-statistik-bps.md`](./docs/tabel-statistik-bps.md) — alur data API Bolata,
  preset visual, paginasi 3 kolom/15 baris, caption bilingual, dan glosarium istilah.

## Untuk agent / kolaborasi antar-tool

- [`AGENTS.md`](./AGENTS.md) — tech stack, aturan arsitektur wajib (two-tier state),
  konvensi UI, perintah verifikasi, dan protokol git.
- [`PRD.md`](./PRD.md) — visi produk, batasan arsitektur, roadmap, dan acceptance criteria.
- [`PROGRESS.md`](./PROGRESS.md) — status terakhir, file yang diubah, dan langkah
  berikutnya. Perbarui sebelum sesi berakhir.
- [`CLAUDE.md`](./CLAUDE.md) — penunjuk untuk agent yang membaca CLAUDE.md.

Saat pindah agent (misalnya OpenCode ↔ Antigravity), cukup kirim:

> Baca `AGENTS.md`, `PRD.md`, `src/types/book.ts`, dan `PROGRESS.md`; jalankan
> `git status`/`git diff`, lalu lanjutkan langkah berikutnya.


## Fitur editor

- **Kertas B5 BPS** (176 × 250 mm; 499 × 709 pt @72 DPI) dengan bayangan dan margin.
- **Navigasi kanvas**: `Space` + drag atau middle-click untuk pan, scroll untuk pindah
  halaman, `Ctrl` + scroll untuk zoom di posisi kursor, tombol `Fit` untuk menyesuaikan
  layar.
- **Objek**: teks, kotak, dan gambar (unggah dari file). Seleksi + `Transformer` untuk
  resize/rotate.
- **Halaman fisik**: daftar halaman terpadu dengan master page, palet blok (Judul Bab,
  Subbab, Heading, Subjudul, Teks, Tabel), TOC, dan outline otomatis.
- **Tabel statistik BPS**: tabel dari API Bolata dirender dengan header oranye, band
  nomor kolom, baris belang, baris total, caption bilingual, dan paginasi otomatis
  maksimal 3 kolom/15 baris per halaman. Lihat
  [`docs/tabel-statistik-bps.md`](./docs/tabel-statistik-bps.md).
- **Hot vs cold state**: Konva menangani gerakan saat drag/transform, store hanya
  diperbarui pada `dragend` / `transformend`.
- **Edit teks**: double-click teks memunculkan `textarea` HTML di posisi/ukuran/rotasi
  yang sama. `Esc`, `Ctrl+Enter`, atau klik di luar untuk menyimpan.
- **Undo / redo** berbasis snapshot halaman.
- **Ekspor**: PNG (pixelRatio 3) dan PDF sesuai ukuran halaman via `jsPDF`.

## Antarmuka (UI)

- **Tailwind CSS v4** (`@tailwindcss/vite`) dengan token warna di `src/index.css`.
- **Radix UI** + komponen bergaya shadcn/ui di `src/components/ui/` (button, input,
  menubar, dropdown-menu, tabs, tooltip, popover, select, slider, accordion, separator).
- **Menu bar** ala Adobe (File, Edit, View, Object, Type) memakai `Menubar`.
- **Rail ikon** di kiri (`EditorRail`) memilih panel kiri kontekstual: Halaman, Blok,
  Master, Layer, TOC, Outline.
- **Panel kiri** kontekstual dan **panel kanan** (Properti / Dokumen); lebar panel bisa
  diatur lewat `react-resizable-panels`.
- **Scrubby input** kustom: label X/Y/W/H/R/O bisa digeser untuk mengubah nilai,
  dan nilainya tetap bisa diketik.
- **Tooltip** pada tool strip menampilkan nama alat + pintasan keyboard.

### Pintasan keyboard

| Aksi | Pintasan |
| --- | --- |
| Pan kanvas | `Space` + drag / middle-click |
| Pindah halaman | Scroll |
| Zoom | `Ctrl` + Scroll |
| Zoom in / out | `Ctrl` + `+` / `Ctrl` + `-` |
| Fit ke layar | `Ctrl` + `0` |
| Tambah teks / kotak | `T` / `R` |
| Edit teks | Double-click |
| Undo / redo | `Ctrl` + `Z` / `Ctrl` + `Shift` + `Z` |
| Naik / turun lapisan | `Ctrl` + `]` / `Ctrl` + `[` |
| Hapus objek | `Delete` |

## Struktur

```
src/
├── components/
│   ├── canvas/
│   │   ├── EditorStage.tsx      # Stage, zoom/pan, Transformer, shortcut
│   │   ├── PageSheet.tsx        # Kertas + margin
│   │   ├── CanvasObject.tsx     # Render objek
│   │   ├── TableCanvasObject.tsx# Renderer tabel BPS (fragmen, caption, footer)
│   │   └── TextEditorOverlay.tsx# Textarea overlay saat edit teks
│   ├── layout/
│   │   ├── MenuBar.tsx          # Menu File/Edit/View/Object/Type
│   │   ├── ToolStrip.tsx        # Alat, undo/redo, zoom, ekspor
│   │   ├── EditorRail.tsx       # Rail ikon pemilih panel kiri
│   │   ├── LeftPanel.tsx        # Panel kontekstual (Halaman/Blok/Master/...)
│   │   └── PageBlockPalette.tsx # Palet blok halaman
│   ├── table/                   # DatasetCatalog, TableWorkbench
│   ├── ui/                      # Komponen shadcn-style (Radix)
│   │   ├── scrubby-input.tsx    # Input angka scrub (custom)
│   │   ├── color-field.tsx      # Color picker (popover)
│   │   └── Inspector.tsx        # Panel properti
│   └── ...
├── store/useEditorStore.ts      # Halaman, fragmen tabel, seleksi, undo/redo
├── types/document.ts            # Halaman kanvas B5 dan elemen visual
├── types/book.ts                # Template buku dan API data binding
├── lib/                         # factory, export, presets, glosarium BPS, utils
├── services/bolataApi.ts        # Fetch + parser dataset Bolata
└── hooks/useImage.ts
```

## Roadmap

- [x] Editor kanvas visual dan UI dasar
- [x] Preset halaman B5 BPS dan outline contoh Front Matter/Bab
- [x] Model template API-bound dan slot tabel bertipe
- [ ] Konfigurasi API global dan sinkronisasi payload
- [ ] Pagination narasi/tabel, Auto-TOC, dan PDF B5 vektor
