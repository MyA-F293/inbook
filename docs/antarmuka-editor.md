# Antarmuka Editor

Ringkasan susunan antarmuka, panel, dan interaksi kanvas. Panduan ini membantu
kontributor menemukan komponen yang tepat sebelum menambah fitur UI.

## 1. Tata letak

```
┌──────────────────────────────────────────────────────────────┐
│ MenuBar: File · Edit · View · Object · Type      ukuran B5   │
├───┬────────────┬─────────────────────────────┬───────────────┤
│ R │ Panel kiri │ ToolStrip (alat, zoom)      │ Panel kanan   │
│ a │ kontekstual│─────────────────────────────│ Properti /    │
│ i │            │                             │ Dokumen       │
│ l │ Halaman /  │        Kertas B5 BPS        │               │
│   │ Blok /     │      (kanvas Konva)         │               │
│   │ Master /   │                             │               │
│   │ Layer /    │                             │               │
│   │ TOC /      │                             │               │
│   │ Outline    │                             │               │
├───┴────────────┴─────────────────────────────┴───────────────┤
│ StatusBar: halaman, ukuran dokumen, jumlah objek, zoom       │
└──────────────────────────────────────────────────────────────┘
```

Root layout memakai `h-screen w-screen overflow-hidden select-none`; panel kiri/kanan
memakai `PanelGroup` + `PanelResizeHandle` (`react-resizable-panels` v2).

## 2. Rail ikon (`EditorRail.tsx`)

Rail vertikal di paling kiri memilih panel yang tampil. Hanya satu panel aktif, jadi
tidak ada dua sistem navigasi.

| Item | Isi panel |
| --- | --- |
| Halaman | Daftar halaman, penanda master, menu Apply Master / hapus, tombol Tambah halaman |
| Blok | Palet blok siap sisip: Judul Bab, Subbab, Heading, Subjudul, Teks, Tabel |
| Master | Master page + mode edit master (sisi kiri/kanan untuk facing pages) |
| Layer | Urutan objek halaman aktif (paling atas = paling depan) |
| TOC | Daftar isi otomatis dari halaman fisik |
| Outline | Struktur Bab → Subbab → Tabel |

`LeftPanel.tsx` menerima `tab` bertipe `LeftPanelTab` dan hanya merender satu bagian,
sehingga setiap tanggung jawab tetap terpisah dan mudah diuji.

## 3. ToolStrip

Urutan tombol: `Undo` · `Redo` → `Tambah halaman` · `Tambah teks` · `Tambah kotak` ·
`Impor gambar` · `Tabel API Bolata` → `Zoom out` · `Zoom in` · `Fit` · `Ekspor`.
Setiap tombol ikon wajib punya tooltip berisi nama alat + pintasan.

## 4. Posisi blok baru

`addPageBlock()` menempatkan blok baru **di bawah konten terakhir** halaman aktif
(`batas bawah + 12`), bukan pada posisi tetap. Ini mencegah Subbab tertimpa tabel.
Halaman baru dari tombol Tambah halaman disisipkan setelah halaman aktif lalu langsung
dipilih.

## 5. Navigasi kanvas

| Aksi | Interaksi |
| --- | --- |
| Pindah halaman | Scroll roda mouse (ada ambang 40 px agar tidak lompat) |
| Zoom di posisi kursor | `Ctrl`/`Cmd` + scroll |
| Pan | `Space` + drag, atau middle-click + drag |
| Fit ke layar | Tombol Fit atau `Ctrl` + `0` |

Wheel biasa sengaja dipakai untuk pindah halaman agar menelusuri buku terasa seperti
membalik halaman; zoom dipindah ke `Ctrl` + scroll.

## 6. Panel kanan

- **Properti** — transform objek (X/Y/W/H/rotasi/opacity), tipografi, warna, dan
  pintasan. Semua input angka memakai `ScrubbyInput`.
- **Dokumen** — properti halaman/master.

Nilai slider/scrub memakai transaksi: `beginTransaction()` →
`updateElement(..., { commit: false })` → `endTransaction()`, sehingga undo tidak
membanjiri history.

## 7. Pintasan keyboard

| Aksi | Pintasan |
| --- | --- |
| Pan kanvas | `Space` + drag / middle-click |
| Pindah halaman | Scroll |
| Zoom | `Ctrl` + Scroll |
| Zoom in / out | `Ctrl` + `+` / `Ctrl` + `-` |
| Fit ke layar | `Ctrl` + `0` |
| Tambah teks / kotak | `T` / `R` |
| Edit teks | Double-click |
| Undo / redo | `Ctrl` + `Z` / `Ctrl` + `Shift` + `Z` (atau `Ctrl` + `Y`) |
| Naik / turun lapisan | `Ctrl` + `]` / `Ctrl` + `[` |
| Batalkan seleksi | `Esc` |
| Hapus objek | `Delete` / `Backspace` |

## 8. Alur menambah tabel dari API

1. Tombol **Tabel API Bolata** di ToolStrip membuka `DatasetCatalog`.
2. Pilih dataset → payload diambil lewat proxy `/api-bolata/`.
3. Parser membentuk tabel BPS (judul bilingual, kolom, baris, catatan/sumber).
4. Tabel ditempatkan di halaman tabel; bila lebih dari 3 kolom atau 15 baris, halaman
   lanjutan dibuat otomatis.
5. **Table Workbench** dipakai untuk menyunting judul, label ID/EN, urutan/hide kolom,
   baris total, dan batas baris/kolom per halaman.

Detail aturan tabel ada di [`tabel-statistik-bps.md`](./tabel-statistik-bps.md).

## 9. Konvensi komponen

- Gunakan komponen di `src/components/ui/` (Radix + gaya shadcn/ui); jangan membuat
  ulang dropdown, tooltip, atau slider.
- Warna lewat token (`bg-panel`, `text-muted-foreground`, `border-border`), kecuali
  warna konten dokumen (objek/tabel).
- UI padat: tinggi kontrol 24–32 px, teks 10–12 px, ikon 14–16 px.
- Jangan menggabungkan Pages, Master, TOC, Outline, dan Layers dalam satu komponen.
