# Pengembangan Lokal

Panduan menjalankan, men-debug, dan memverifikasi inbook di mesin sendiri.

## 1. Prasyarat

- Node.js LTS (repo ini diuji pada Node 24 / npm 11).
- Browser modern (Chrome/Edge terbaru) — kanvas memakai `canvas` 2D dan
  `react-resizable-panels`.
- Koneksi internet hanya dibutuhkan untuk fitur **Tabel API Bolata** dan pemuatan
  font (jika tersedia di sistem).

## 2. Perintah

```bash
npm install       # sekali per perubahan dependency
npm run dev       # Vite dev server
npm run build     # tsc -b && vite build  (wajib lulus sebelum commit)
npm run typecheck # tsc -b
npm run lint      # oxlint
npm run preview   # menyajikan hasil build
```

Dev server default di `http://localhost:5173`. Bila port sudah dipakai instance lain:

```bash
npm run dev -- --port 5199 --bypass-lock
```

## 3. Proxy API Bolata

Fitur tabel mengambil data dari API Bolata lewat proxy Vite (`vite.config.ts`):

```ts
server: {
  proxy: {
    '/api-bolata': {
      target: 'https://bolata.barrukab.go.id/api',
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api-bolata/, ''),
    },
  },
}
```

Konsekuensinya:

- Proxy hanya aktif pada `npm run dev`. Pada `npm run preview` atau build statis,
  `/api-bolata` tidak diteruskan dan tabel API akan gagal dimuat.
- Untuk deployment, arahkan path `/api-bolata` ke API yang sama lewat reverse proxy
  server (nginx, Vercel rewrite, dsb.).
- Kredensial tidak disimpan di template; hanya `credentialRef`.

Endpoint yang dipakai:

| Endpoint | Kegunaan |
| --- | --- |
| `/api-bolata/datasets_get.php` | Katalog dataset |
| `/api-bolata/apidataset.php?id=<id>&type=bda` | Payload dataset |

## 4. Penyimpanan lokal (auto-save)

Proyek editor disimpan otomatis oleh Zustand `persist` di `localStorage`:

| Item | Nilai |
| --- | --- |
| Key | `inbook-editor-template-v1` |
| Field | `pages`, `masterPages`, `activePageId`, `editingMasterSide` |
| Format | `{ state: {...}, version: 0 }` |

Saat proyek dimuat, state melewati pipeline pemulihan (urutan ini penting):

```
upgradeBpsTablePresentation   → preset tabel, posisi, label bilingual
repaginateBpsTables           → potong ulang fragmen tabel (3 kolom/15 baris)
normalizeTablePages           → satu tabel utama per halaman
numberTableBlocks             → nomor tabel 1.1.1 + label halaman
normalizeSubchapterBlocks     → ukuran/layout subbab
```

**Menyetel ulang editor** (mis. data uji rusak):

1. Buka DevTools → Application → Local Storage → `http://localhost:5173`.
2. Hapus key `inbook-editor-template-v1`.
3. Reload halaman.

**Mencadangkan/memindahkan proyek:** salin nilai key tersebut (JSON). Karena `pages`
berisi halaman fisik, seluruh tabel, subbab, dan master ikut terbawa. Jangan menyimpan
node Konva, DOM, atau `File` ke JSON.

> Catatan: template lama tanpa versi preset otomatis dimutakhirkan satu kali. Selalu
> cadangkan JSON sebelum mengubah `BPS_TABLE_PRESENTATION_VERSION`.

## 5. Verifikasi sebelum commit

Checklist minimum (definisi "selesai" di `AGENTS.md`):

```bash
npm run typecheck
npm run lint
npm run build
```

Uji manual di browser:

1. Tambah halaman (tombol di panel Halaman), pastikan halaman baru terpilih dan muncul
   setelah halaman aktif.
2. Tambah blok Subbab lalu Tabel dari panel **Blok** — tabel harus berada di bawah
   Subbab, tidak menimpa.
3. Terapkan dataset Bolata > 3 kolom → harus terbentuk halaman lanjutan dengan kolom
   kunci diulang dan caption bilingual.
4. Scroll di kanvas memindah halaman; `Ctrl` + scroll mengubah zoom.
5. Ekspor PNG dan PDF halaman aktif.

### Verifikasi headless (opsional)

Untuk memeriksa render tanpa membuka browser manual:

```bash
# jalankan Chrome headless dengan port debug
chrome --headless=new --remote-debugging-port=9222 \
       --user-data-dir=%TEMP%\chrome-inbook about:blank
```

Lalu kendalikan lewat CDP (Node `WebSocket` + `fetch http://127.0.0.1:9222/json/list`):
isi `localStorage`, reload, ambil `Page.captureScreenshot`, dan baca state lewat
`Runtime.evaluate`. Tambahkan hook dev sementara bila perlu membaca store:

```ts
if (import.meta.env.DEV) {
  (globalThis as { __inbookStore?: unknown }).__inbookStore = useEditorStore;
}
```

**Hapus hook tersebut setelah verifikasi** agar tidak ikut ter-commit.

## 6. Kendala umum

| Gejala | Sebab / solusi |
| --- | --- |
| `does not provide an export named X` setelah ganti dependency | Hapus `node_modules/.vite`, restart dev server |
| Dev server kedua gagal start | Pakai `--port 5199 --bypass-lock` |
| Panel kiri membengkak / kanvas melebar | `autoSaveId` panel tersimpan; reset layout lewat DevTools atau ubah ukuran panel |
| Font tabel terlihat lain | `Myriad Pro` tidak terpasang → fallback `Myriad/Segoe UI/Arial` (normal) |
| Tabel API kosong | Proxy tidak aktif (bukan `npm run dev`) atau endpoint/musim gagal |
| Data lama berperilaku aneh | Hapus key localStorage atau sesuaikan versi preset + migrasi |
| `npx shadcn init` menghasilkan import `from "cn"` | v4.24 memakai Base UI; komponen Radix di repo ditulis manual |
| Lint lulus dengan peringatan `set-state-in-effect` | Peringatan lama pada komponen UI, bukan error |

## 7. Struktur singkat

| Path | Isi |
| --- | --- |
| `src/components/canvas/` | Stage, kertas, render objek/tabel, overlay edit teks |
| `src/components/layout/` | Menu bar, tool strip, rail, panel kiri |
| `src/components/table/` | Katalog dataset, workbench tabel |
| `src/components/ui/` | Komponen Radix bergaya shadcn + Inspector/StatusBar |
| `src/store/useEditorStore.ts` | State dokumen, fragmen tabel, history |
| `src/lib/` | Preset, glosarium BPS, util, ekspor |
| `src/services/bolataApi.ts` | Fetch + parser dataset |
| `docs/` | Dokumentasi ini, UI editor, dan aturan tabel BPS |
