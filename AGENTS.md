# Project Context: inbook — Statistical Book Publishing Studio

> File ini adalah **sumber kebenaran** untuk semua coding agent (OpenCode, Claude Code,
> Antigravity, Cursor, dll). Baca ini dulu sebelum menyentuh kode.
> Status progres terbaru ada di [`PROGRESS.md`](./PROGRESS.md).

## Ringkasan

Fondasi yang tersedia adalah editor layout visual berbasis browser dengan kanvas B5 BPS
(176 × 250 mm; 499 × 709 pt),
objek teks/kotak/gambar, Transformer, inline text edit, undo/redo, dan ekspor PNG/PDF.
Arah produk adalah studio penerbitan buku statistik berbasis template/API: data-driven
layout untuk narasi/tabel panjang, serta Konva khusus untuk kover, pembatas bab, dan
infografis.
Status implementasi dan task berikutnya ada di [`PROGRESS.md`](./PROGRESS.md); spesifikasi
produk ada di [`PRD.md`](./PRD.md).

## Tech Stack

| Bagian | Teknologi |
| --- | --- |
| Framework | React 19 + TypeScript 7 + Vite 8 |
| Kanvas | Konva 10 (`react-konva` 19) |
| State dokumen | Zustand 5 (single store: `src/store/useEditorStore.ts`) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`, token di `src/index.css`) |
| Komponen UI | Radix UI + gaya shadcn/ui (New York) di `src/components/ui/` |
| Ikon | `lucide-react` |
| Panel resizable | `react-resizable-panels` **v2.1.7** (JANGAN upgrade ke v4, API-nya berubah total) |
| Ekspor | `jspdf` (dynamic import) |
| Lint | `oxlint` |

## Aturan Arsitektur (WAJIB)

1. **Two-tier state (hot vs cold).**
   - JANGAN panggil aksi Zustand atau `setState` React di dalam `onDragMove`,
     `onTransform`, `onWheel`, atau event pointer berulang.
   - Mutasi node Konva langsung (atau via ref), lalu simpan ke store **hanya** di
     `onDragEnd` / `onTransformEnd` / akhir gesture.
2. **Transaksi untuk kontrol inspector.**
   - Slider/scrub memakai `beginTransaction()` → `updateElement(..., { commit: false })`
     → `endTransaction()`. Jangan commit history per frame.
   - Setiap `updateElement` default-nya commit satu snapshot (max 50 di `past`).
3. **Sistem koordinat.** Editor visual memakai koordinat pt/px @72 DPI (B5 BPS =
   499 × 709; A4 = 595 × 842). Model template menyimpan ukuran/margin halaman dalam mm;
   konversi ke koordinat kanvas harus eksplisit (`pt = mm × 72 / 25.4`).
4. **Edit teks.** Teks statis dirender `<Text>` Konva. Saat double-click, sembunyikan
   `<Text>` dan tampilkan `<textarea>` HTML di posisi/ukuran/font/rotasi yang sama
   (`TextEditorOverlay.tsx`). Commit pada `Esc`, `Ctrl+Enter`, atau blur.
5. **Transform → ukuran.** Di `onTransformEnd`: baca `scaleX/scaleY`, reset ke 1, lalu
   simpan `width/height = ukuranAwal * scale`. Jangan menyimpan scale ke store.
6. **Ekspor** hanya mengambil area halaman (`capturePageImage` menyimpan & memulihkan
   transform group). Jangan ekspor seluruh workspace.
7. **ZIndex = urutan array `page.elements`.** Elemen terakhir = paling depan.
   `moveLayer` memindah satu langkah.
8. **Pisahkan layout buku dari kanvas.** Jangan render ratusan halaman narasi/tabel
   dengan Konva. Gunakan engine HTML/CSS print yang dipilih untuk pagination; Konva
   hanya untuk halaman visual dan infografis.
9. **Model proyek harus serializable.** Simpan data biasa sesuai `src/types/book.ts`;
   jangan simpan node Konva, DOM node, `File`, atau objek browser ke JSON proyek.
10. **Kredensial API.** Template hanya boleh menyimpan referensi kredensial lokal
    (`credentialRef`), bukan token/API key mentah.
11. **Parent Pages dan navigasi.** `pages` adalah urutan halaman fisik yang terpadu;
    setiap `BookPage` menunjuk `masterId`. Elemen master dirender terkunci di belakang
    `localElements`; perubahan master harus memengaruhi seluruh halaman turunannya.
12. **Tabel API.** Data Bolata diparsing menjadi `StatisticalTableBlock`; edit grid
    disimpan sebagai `TableTransformRules`, bukan dengan mengubah payload API mentah.
    Fragmen tabel ditambahkan sebagai halaman fisik dan tidak boleh dirender sebagai
    ratusan objek Konva dalam alur narasi.
13. **Template tabel BPS.** Gunakan presentasi standar BPS (header oranye, baris
    belang, judul bilingual, subbab, dan garis horizontal); font dokumen adalah
    `Myriad Pro` dengan fallback `Myriad/Segoe UI`.
14. **Nomor tabel dan auto-save.** Nomor tabel diturunkan otomatis dari subbab dan
    urutan tabel; nomor kolom berada pada baris header terpisah. Daftar tabel dibangun
    dari halaman fisik dan template editor disimpan otomatis ke localStorage.
15. **Template halaman.** Gunakan template `blank`, `table`, atau `subchapter-table`.
    Satu halaman utama hanya memuat satu tabel; fragmentasi hanya diperbolehkan untuk
    halaman lanjutan tabel.
16. **Outline buku.** Struktur panel adalah `Bab → Subbab → Tabel`; identitas subbab
    berasal dari `BookPage` atau tabel yang diwarisi. Penghapusan halaman harus
    menghapus seluruh fragmen tabel yang terikat, bukan hanya halaman aktif.
17. **Komposisi halaman.** Gunakan palet blok drag-and-drop; jangan membuat template
    halaman khusus yang menyembunyikan elemen. Heading/subbab/tabel harus berupa
    elemen serializable dan menjadi sumber TOC/outline.
18. **Slot tabel.** Blok tabel kosong adalah placeholder serializable; dataset hanya
    mengisi placeholder pada halaman aktif, bukan membuat tabel tambahan tanpa izin.
19. **Modularitas.** Renderer tabel, palet blok, dan komponen kanvas harus dipisahkan
    menurut tanggung jawab. Gunakan `DOCUMENT_FONT_FAMILY` sebagai font dokumen default.
20. **Ukuran komponen.** Hindari komponen UI yang menggabungkan Pages, Master, TOC,
    Outline, dan Layers; pisahkan panel/tanggung jawab agar dapat dipelihara dan diuji
    secara mandiri.
21. **Layout subbab.** Subbab dirender dua baris: nomor + judul Indonesia pada baris
    pertama, judul Inggris sejajar dengan judul Indonesia pada baris kedua. Tabel
    tidak boleh menggambar ulang subbab bila halaman sudah memiliki blok Subbab.
22. **Nomor subbab dan tabel.** Gunakan celah nomor terendah setelah penghapusan.
    Satu halaman utama hanya memuat satu tabel; migrasi state lama harus memisahkan
    tabel tambahan ke halaman fisik baru.
23. **Placeholder tabel.** Tabel kosong wajib menampilkan judul bilingual, header
    BPS, nomor kolom, dan baris kosong. Jangan menggambar subbab dari tabel jika
    halaman sudah memiliki blok Subbab.

## Konvensi UI

- Gunakan komponen di `src/components/ui/` (button, input, menubar, dropdown-menu,
  tabs, tooltip, popover, select, slider, accordion, separator) — jangan buat ulang.
- Warna wajib lewat token (`bg-panel`, `text-muted-foreground`, `border-border`, ...).
  Hindari hex acak kecuali konten dokumen (warna objek).
- UI harus padat: tinggi kontrol 24–32px, teks 10–12px, ikon 14–16px.
- Tooltip pada tombol ikon wajib menyertakan nama alat + shortcut.
- `ScrubbyInput` dipakai untuk semua input angka (X/Y/W/H/rotasi/opacity/font size).
- Root layout: `h-screen w-screen overflow-hidden select-none`.
- Panel kiri/kanan memakai `PanelGroup` + `PanelResizeHandle` (`className="panel-handle"`).

## Struktur Folder

```
src/
├── components/
│   ├── canvas/     EditorStage (Stage, zoom/pan, Transformer, shortcut)
│   │               PageSheet, CanvasObject, TextEditorOverlay
│   ├── layout/     MenuBar, ToolStrip, LeftPanel (Pages/Layers)
│   └── ui/         komponen Radix/shadcn + Inspector, StatusBar,
│                   scrubby-input, color-field
├── store/          useEditorStore (pages, masterPages, active page, viewport, history)
├── types/          document.ts (halaman kanvas B5) dan book.ts (template/API bindings)
├── lib/            factory, export, exportActions, canvasRefs, inputState, utils
└── hooks/          useImage
```

## Perintah

```bash
npm run dev        # Vite di http://localhost:5173
npm run build      # tsc -b && vite build  (WAJIB lulus sebelum commit)
npm run typecheck  # tsc -b
npm run lint       # oxlint
```

**Definisi "selesai"**: `npm run build` dan `npm run lint` lulus, fitur teruji di
browser, dan `PROGRESS.md` diperbarui.

Catatan lingkungan:

- TypeScript 7 sudah menghapus `baseUrl`; alias `@/*` cukup lewat `paths` + `resolve.alias`.
- Jika muncul error "does not provide an export named X" setelah ganti dependency,
  hapus `node_modules/.vite` dan restart dev server.
- Dev server kedua bisa bentrok; pakai `--port 5199 --bypass-lock` untuk verifikasi.
- `npx shadcn init` (v4.24) menghasilkan style `base-nova` berbasis Base UI dengan import
  `from "cn"` yang rusak. Komponen Radix ditulis manual; `components.json` diset
  `"style": "new-york"`.

## Git & Handover

- Branch: `feat/<topik>`, `fix/<topik>`, `chore/<topik>`. Jangan commit langsung ke `main`.
- Commit kecil per fitur, pesan: `feat: ...`, `fix: ...`, `chore: ...`, `docs: ...`.
- Push branch dan buat PR setiap satu unit kerja selesai.
- Jangan commit `node_modules`, `dist`, atau file sementara.
- **Sebelum sesi berakhir / token habis**: jalankan `git status`, lalu perbarui
  `PROGRESS.md` (selesai, file yang diubah, langkah berikutnya, kendala).

## Tool Konteks (opsional, tidak wajib)

- **Repomix** — `npx repomix` membuat ringkasan seluruh repo (`repomix-output.xml`)
  untuk dibaca agent baru dalam sekali jalan.
- **Context7 MCP** — dokumentasi versi terbaru `react-konva`, `konva`, `shadcn`,
  `tailwindcss`; kurangi halusinasi API lama.
- **Task Master** — `tasks.json` PRD-driven dengan status `pending`/`in-progress`/`done`
  jika butuh pelacakan lebih rinci daripada `PROGRESS.md`.

## Prompt Handover untuk Agent Baru

> Baca `AGENTS.md`, `PRD.md`, `src/types/book.ts`, dan `PROGRESS.md`; jalankan
> `git status`/`git diff`, lalu lanjutkan satu task berikutnya. Patuhi aturan two-tier
> state dan perbarui `PROGRESS.md` sebelum selesai.

## Roadmap API Template Publishing

- [x] Fondasi editor kanvas B5 dan UI outline
- [x] Model template API-bound dan slot tabel bertipe
- [ ] Konfigurasi API global dan template store
- [ ] Fetch/sync tabel API dan pagination multi-halaman
- [ ] Interpolasi variabel pada narasi bilingual
- [ ] Binding data API untuk teks/grafik visual
- [ ] Auto-TOC dan PDF B5 vektor
