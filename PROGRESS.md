# Project Progress & Agent Handover Log (inbook — API Template Publishing Studio)

> **Instruksi untuk agent (Antigravity / OpenCode):**
> 1. Baca `AGENTS.md`, `PRD.md`, `src/types/book.ts`, dan status terkini sebelum mulai;
>    jalankan `git status`/`git diff`.
> 2. Kerjakan satu task `[ ]` per sesi hingga lulus verifikasi.
> 3. Pertahankan arsitektur Konva 60fps: jangan update React/Zustand pada event gerak
>    berulang.
> 4. Perbarui checklist dan status setelah selesai; jangan tandai task selesai tanpa
>    acceptance criteria yang terpenuhi.

## Status Terkini

- **Diperbarui:** 2026-12-15
- **Fase aktif:** Fase 2 — Tabel Statistik Terikat API
- **Task berikutnya:** `T2.3 Persistensi Template & Sinkronisasi Proyek`
- **File terakhir diubah:** `docs/README.md`, `docs/pengembangan-lokal.md`,
  `docs/antarmuka-editor.md`, `docs/tabel-statistik-bps.md`, `README.md`,
  `src/components/canvas/TableCanvasObject.tsx`,
  `src/components/canvas/EditorStage.tsx`, `src/components/ui/Inspector.tsx`,
  `src/lib/bpsGlossary.ts`, `src/lib/tablePresets.ts`, `src/lib/tableUtils.ts`,
  `src/services/bolataApi.ts`, `src/store/useEditorStore.ts`,
  `src/components/layout/EditorRail.tsx`, `src/components/layout/LeftPanel.tsx`,
  `src/components/layout/ToolStrip.tsx`, `src/App.tsx`.
- **T1.1 selesai:** Kontrak API-bound, preset kanvas B5 BPS, status ukuran dokumen, dan
  outline Front Matter/Bab I–XIII sudah tersedia.
- **T1.2 selesai:** Daftar halaman terpadu dapat dipilih; master `[None]`, `A-Romawi`,
  `B-Isi-Buku`, dan `C-Pembatas` dapat diedit, diterapkan ke halaman, dan diwariskan
  sebagai layer terkunci. Folio Romawi/Arab serta `{{folio}}`, `{{bab}}`, dan nama bab
  Inggris dirender pada master.
- **T2.1 selesai:** Proxy Bolata, katalog dataset, parser defensif, elemen tabel kanvas,
  Table Workbench, transform rules, format angka BPS, urutan baris/kolom, group header,
  visibilitas, baris total, dan sinkronisasi API aman tersedia.
- **T2.2 selesai:** Tabel B5 dirender tanpa garis vertikal, mendukung header bertingkat,
  kolom kunci pada pemotongan horizontal, serta membuat fragmen halaman dengan
  `Lanjutan Tabel / Continued Table`; catatan dan sumber hanya tampil pada fragmen terakhir.
- **T2.3 selesai:** Template tabel standar BPS tersedia sebagai preset reusable dengan
  header oranye, judul bilingual, baris total, dan transform rules yang tetap berlaku
  setelah sinkronisasi API.
- **T2.4 selesai:** Format tabel diselaraskan ke referensi BPS: subbab/subjudul ID/EN,
  font `Myriad Pro` dengan fallback, serta baris belang pada tabel.
- **T2.5 selesai:** Nomor tabel dihitung otomatis dari subbab dan urutan tabel,
  nomor kolom ditampilkan pada baris header tersendiri, Daftar Tabel (TOC) otomatis,
  dan template tersimpan ke localStorage saat berubah.
- **T2.6 selesai:** Template halaman `Blank`, `Tabel`, dan `Subbab + Tabel` tersedia.
  Pemilihan dataset hanya mengisi template tabel kosong; halaman dengan tabel aktif
  tidak ditimpa dan akan mendapatkan halaman tabel baru.
- **T2.7 selesai:** Halaman dapat dihapus dari menu, outline menampilkan struktur
  `Bab I → Subbab → Tabel`, dan template `Subbab + Tabel` memuat heading serta slot
  dataset yang nyata.
- **T2.8 selesai:** Palet blok drag-and-drop menggantikan template khusus: Judul Bab,
  Subbab, Heading, Subjudul, Teks, dan Tabel dapat dijatuhkan ke halaman. TOC dibangun
  dari heading dan tabel, sedangkan slot tabel kosong tidak masuk sebagai entri tabel.
- **T2.9 selesai:** Komposisi halaman memakai palet blok yang dapat diklik atau
  diseret; slot tabel terhubung ke dataset pada halaman yang sama dan TOC mengambil
  heading/subbab serta tabel nyata.
- **T2.10 selesai:** Myriad Pro dijadikan font dokumen default, penomoran subbab
  dihitung dari seluruh halaman/tabel (`1.1`, `1.2`, ...), dan renderer tabel/palet
  blok dipisahkan ke komponen modular.
- **T2.11 selesai:** Panel kiri dipisahkan menjadi komponen Pages/Master, Palet,
  TOC, Outline, dan Layers; `CanvasObject` hanya menjadi dispatcher, sedangkan
  renderer tabel berada pada komponen khusus.
- **T2.12 selesai:** Blok Subbab dirender dua baris: nomor + judul Indonesia pada
  baris pertama, judul Inggris sejajar dengan judul Indonesia pada baris kedua.
  Tabel tidak menggambar ulang subbab bila halaman sudah memiliki blok Subbab.
- **T2.13 selesai:** Tabel kosong menampilkan judul ID/EN, header BPS, nomor kolom,
  dan baris kosong untuk edit manual/API. Satu tabel utama dibatasi per halaman,
  nomor subbab memakai celah terendah setelah penghapusan, dan state lama dengan
  banyak tabel dipisah otomatis ke halaman baru.
- **T2.14 selesai:** Placeholder tabel menghormati blok Subbab yang sudah ada,
  menampilkan judul ID/EN dan struktur kosong tanpa menggambar ulang subbab.
  Penghapusan Subbab membersihkan metadata tabel dan penambahan ulang memakai nomor
  celah terendah.
- **T2.15 selesai:** Tampilan tabel disamakan dengan referensi buku statistik BPS:
  header oranye pekat dengan label ID tebal + EN tebal-miring, band nomor kolom oranye
  muda bergaris hitam, baris belang krem mulai baris pertama, baris total oranye dengan
  label gabungan kolom awal, caption `Tabel/Table` bergaris bawah + nomor tabel,
  judul ID tebal dan EN tebal-miring, serta kolom mengisi lebar halaman tanpa
  mengecilkan font. Alignment kolom diinferensi dari data (sejak T2.17: kolom kunci
  rata kiri, kolom lain rata tengah) dan preset lama dimutakhirkan otomatis saat
  proyek dimuat.
- **T2.16 selesai:** Blok Subbab bertahan saat dataset diterapkan/di-sync ke halaman
  tabel (`createTablePages` menyimpan elemen non-tabel), dan ukuran Subbab diturunkan
  ke ±11 pt agar sebanding dengan tabel. Tabel yang diganti diletakkan tepat di bawah
  blok Subbab, bukan menimpanya. Subbab lama 14 pt ikut dinormalkan saat proyek dimuat.
- **T2.17 selesai:** Tata letak baku tabel diubah: kolom pertama (kolom kunci) rata
  kiri, seluruh kolom lain dan semua header rata tengah (preset v3). Lebar kolom kini
  dijamin memuat kata terpanjang pada header sehingga label tidak terpecah
  ("Kecamata / n"), dan tinggi baris dihitung dari jumlah baris teks aktual agar sel
  yang wrap (mis. "Sumpang Binangae") tidak meluber. Tombol **Tambah halaman** dibuat
  eksplisit di bawah daftar Pages dan di ToolStrip; halaman baru disisipkan setelah
  halaman aktif lalu langsung dipilih.
- **T2.18 selesai:** Satu tabel maksimal **3 kolom per halaman**; kolom sisanya menjadi
  tabel lanjutan di halaman berikutnya dengan kolom 1 (kolom kunci) diulang sebagai
  acuan, sehingga tidak pernah ada dua tabel dalam satu halaman. Blok yang ditambahkan
  dari palet kini diletakkan di bawah konten yang sudah ada (dulu Subbab dan Tabel
  jatuh di `y` yang sama sehingga tabel menimpa Subbab), dan tabel lama yang menimpa
  Subbab digeser otomatis. Migrasi preset v4 menghitung ulang fragmen tabel lama
  (5 kolom → 2 halaman) tanpa perlu membuat ulang tabel.
- **T2.19 selesai:** Navigasi halaman lewat **scroll**: roda mouse biasa pindah ke halaman
  berikut/sebelumnya (`selectPage`), sedangkan **Ctrl/Cmd + scroll** tetap zoom di posisi
  kursor. Petunjuk pintasan di panel Properti diperbarui.
- **T2.20 selesai:** Halaman lanjutan tabel memakai gaya referensi BPS: baris
  `Lanjutan Tabel/Continued Table 1.1.1` di atas tabel (tanpa mengulang caption
  `Tabel/Table` dan judul), mengulang kolom kunci, serta `Catatan/Note:` dan
  `Sumber/Source:` dalam dua kolom (label di kiri, isi menjorok) yang **hanya dicetak
  pada fragmen terakhir**.
- **T2.21 selesai:** Kerangka UI dirapikan mengikuti pola editor desain (referensi
  demo Canvas Editor Konva): rail ikon vertikal di kiri (`EditorRail`) untuk memilih
  panel **Halaman / Blok / Master / Layer / TOC / Outline**, panel kiri menjadi
  kontekstual (`LeftPanel` menerima `tab`), palet blok dipisah dari daftar halaman,
  dan ToolStrip diurutkan ulang (undo/redo → tambah → zoom) tanpa pemisah ganda.
  Tab lama di dalam panel kiri dihapus sehingga tidak ada dua sistem navigasi.
- **T2.22 selesai:** Tabel dari API Bolata kini otomatis bilingual. API hanya
  menyimpan judul/label bahasa Indonesia, sehingga `src/lib/bpsGlossary.ts`
  menerjemahkan istilah statistik BPS (frasa terpanjang lebih dulu, termasuk pola
  "di Kabupaten Barru" → "in Barru Regency") dan memecah label campuran seperti
  "Luas Total Area (km persegi/sq.km)" menjadi `Luas` + `Total Area (km²/sq.km)`.
  Tabel lama yang `labelEn`-nya masih menyalin teks Indonesia atau `titleEn`-nya
  kosong diisi otomatis saat proyek dimuat; terjemahan manual pengguna tidak
  ditimpa. Tinggi header tidak lagi menyisakan baris Inggris kosong saat label EN
  sama dengan ID, dan nomor tabel mewarisi nomor subbab halaman sehingga menjadi
  `1.1.1`.
- **T2.23 selesai (dokumentasi):** Dokumentasi tersedia di dalam repo sehingga bisa
  dibaca offline: `docs/README.md` (indeks), `docs/pengembangan-lokal.md` (prasyarat,
  perintah, proxy `/api-bolata`, key localStorage `inbook-editor-template-v1` + pipeline
  pemulihan, reset/backup data, checklist verifikasi, troubleshooting),
  `docs/antarmuka-editor.md` (rail panel, navigasi, pintasan), dan
  `docs/tabel-statistik-bps.md` (preset, paginasi, glosarium). README menautkan
  indeks tersebut.
- **Belum tersedia:** `useBookStore`, Book Page Preview, persistence proyek, dan PDF
  compiler untuk keseluruhan buku.
- **Catatan keamanan:** Template menyimpan `credentialRef`, bukan token/API key mentah.
- **Verifikasi T1.1:** `npm run build` lulus; `npm run lint` exit 0 dengan warning
  yang sudah ada. UI B5, panel Dokumen, dan outline dicek di browser lokal.
- **Verifikasi T1.2:** Build dan lint lulus; browser lokal membuktikan halaman bisa
  diklik untuk navigasi, mode edit master aktif, dan menu Apply Master tersedia.
- **Verifikasi T2.1/T2.2:** Build dan lint lulus. Browser lokal berhasil mengambil
  katalog dan dataset 366 dari Bolata, membuka Workbench, melakukan Sync API, dan
  membentuk 4 halaman lanjutan dari batas 5 baris per halaman.
- **Verifikasi T2.3:** Template BPS tersedia di Workbench dan telah diverifikasi pada
  render kanvas; pilihan presentasi tersimpan bersama transform rules.
- **Verifikasi T2.4:** Subbab dan judul bilingual tampil pada kanvas, baris belang
  terlihat, dan build/lint lulus. Myriad Pro tidak terpasang pada mesin ini sehingga
  fallback `Myriad/Segoe UI` dipakai saat verifikasi.
- **Verifikasi T2.5:** Reload browser mempertahankan subbab, nomor tabel `1.1.1`,
  label Pages, dan entri Daftar Tabel; nomor kolom tampil sebagai `(1)`–`(4)` pada
  baris terpisah.
- **Verifikasi T2.6:** Template `Subbab + Tabel` berhasil dibuat, dataset kedua
  ditempatkan pada halaman baru, dan bernomor `1.1.2` tanpa mengubah tabel `1.1.1`.
- **Verifikasi T2.7:** Menu hapus mengurangi halaman dan TOC; outline menampilkan tabel
  di bawah subbab 1.1, dan template baru menampilkan placeholder dataset.
- **Verifikasi T2.8:** Drag/drop tabel menghasilkan slot nyata pada kanvas; Subbab
  muncul di TOC; palet blok tersedia dalam panel Pages dan tombolnya dapat diakses.
- **Verifikasi T2.9:** Dataset 366 mengisi slot tabel pada halaman Subbab, nomor tabel
  menjadi `1.1.2`, dan Subbab `1.1 SUBBAB BARU` muncul di daftar isi.
- **Verifikasi T2.10:** Subbab berikutnya otomatis `1.2`; Inspector menampilkan
  Myriad Pro; build/lint lulus; renderer tabel dan palet berada pada file terpisah.
- **Verifikasi T2.11:** Build/lint lulus; browser menampilkan Outline 1.2 dengan tabel
  1.2.1; `LeftPanel` tidak lagi memuat logika TOC, Outline, atau Layers.
- **Verifikasi T2.12:** Browser menampilkan satu blok Subbab dengan dua baris,
  tabel tidak tumpang tindih, dan judul Inggris dapat diedit dari Inspector.
- **Verifikasi T2.13:** Tabel kosong menampilkan struktur siap edit; tabel kedua
  dibuat pada halaman baru; penghapusan Subbab `1.1` lalu penambahan kembali
  menghasilkan `1.1`.
- **Verifikasi T2.14:** Placeholder menampilkan `JUDUL TABEL / TABLE TITLE`,
  header tiga kolom dan tiga baris kosong; tabel tidak menumpuk Subbab; penghapusan
  lalu penambahan kembali menghasilkan Subbab `1.1` dan tabel `1.1.1`.
- **Verifikasi T2.15:** `npm run typecheck`, `npm run build`, dan `npm run lint` lulus.
  Previsualisasi headless (fixture dataset 358) menunjukkan header bilingual hitam di
  atas oranye, band nomor kolom oranye muda bergaris hitam, baris belang krem, baris
  total oranye dengan label gabungan, caption `Tabel/Table` bergaris bawah + `1.1.1`,
  serta sumber tunggal `Sumber / Source: Bolata dataset 358`. Preset v2 otomatis
  menggantikan tampilan tabel lama saat reload.
- **Verifikasi T2.16:** Uji headless pada fixture (Subbab 14 pt + halaman `templateKind:
  table` kosong) lalu memanggil `insertTableBlock`: setelah dataset diterapkan halaman
  tetap memuat `text:Subbab` + `table:Tabel 1.1.1`, `fontSize` ternormalkan ke 11, tabel
  diletakkan di `y = 110.7` (di bawah Subbab, `bottom = 94.7`). Build dan lint lulus.
- **Verifikasi T2.17:** Uji headless pada fixture 5 kolom: setelah reload alignment
  menjadi `left, center, center, center, center` dan `presetVersion: 3`; header tetap
  rata tengah; "Kecamatan" tidak lagi terpecah; baris "Sumpang Binangae" bertambah
  tinggi sehingga teks tidak keluar baris. `addBookPage('blank')` menambah halaman
  (1 → 2), menyisipkannya setelah halaman aktif, dan memilihnya.
- **Verifikasi T2.18:** Fixture tabel 5 kolom + Subbab pada `y` yang sama: setelah
  reload, Subbab tetap 11 pt dan tabel bergeser ke `y = 175` (di bawah Subbab `167`).
  Tabel terpecah menjadi 2 halaman: halaman 1 kolom (1)(2)(3), halaman 2 mengulang
  `Kecamatan` + kolom (4)(5). `maxColsPerPage` = 3, `presetVersion` = 4.
- **Verifikasi T2.19:** Uji CDP: wheel `deltaY = -120` memindahkan halaman aktif dari
  halaman 2 ke 1; wheel di halaman terakhir tidak melewati batas; Ctrl+wheel mengubah
  zoom 1.145 → 1.237 tanpa berpindah halaman.
- **Verifikasi T2.20:** Render headless halaman lanjutan menampilkan
  `Lanjutan Tabel/ Continued Table 1.1.1`, kolom `(1) Kecamatan` diulang bersama
  `(4)` dan `(5)`, baris total, lalu `Catatan/Note:` dan `Sumber/Source:`; halaman
  pertama tidak lagi mencetak catatan/sumber.
- **Verifikasi T2.21:** Uji CDP mengklik tiap item rail: `Blok` → header
  "BLOK HALAMAN" + palet 6 blok, `Master` → "MASTER PAGES (4)", `Layer` → "LAYER",
  `TOC` → "DAFTAR ISI (5)", `Outline` → "OUTLINE BUKU"; semuanya berpindah tanpa
  error. `typecheck`, `lint`, dan `build` lulus.
- **Verifikasi T2.22:** Uji CDP memuat dataset 358 lewat parser aplikasi: judul
  menjadi "Total Area and Number of Islands by District in Barru Regency, 2025" dan
  header `Kecamatan/District`, `Ibu Kota Kecamatan/Capital of District`,
  `Luas/Total Area (km²/sq.km)`, `Persentase…/Percentage of Regency/Municipality
  Area`, `Jumlah Pulau/Number of Islands`. Render 2 halaman menampilkan caption
  bilingual, nomor `1.1.1`, dan header dua baris tanpa ruang kosong.
- **Keputusan engine:** Paged.js/Typst dan Playwright/Chromium masih kandidat; belum ada
  dependency baru yang dipasang.

## Baseline Proyek

- Aplikasi React/Vite, Zustand, UI Tailwind/Radix, serta editor Konva sudah ada.
- Kanvas visual sekarang default B5 BPS (`499 × 709 pt`, setara target `176 × 250 mm`);
  konstanta A4 lama tetap tersedia untuk kompatibilitas.
- Panel Pages kini memakai data `BookPage` dari editor store; perubahan halaman/master
  belum memiliki fitur simpan/muat proyek.
- Data tabel dapat ditarik dari proxy Bolata dan dirapikan di Workbench; persistensi
  seluruh template/proyek belum tersedia.

## Checklist Eksekusi

### Fase 1 — Template Buku B5

- [x] **T1.1 Preset B5 & struktur buku:** Tambah model `StatisticalBookTemplate`,
  `TableTemplateSlot`, payload API bertipe, preset B5, serta outline Front Matter
  Romawi dan Bab I–XIII Arab.
- [x] **T1.2 Parent Pages & unified Pages:** Tambahkan tipe `MasterPage`/`BookPage`,
  daftar `[None]`/A/B/C dan halaman terpadu yang dapat diklik, edit master, apply master,
  layer warisan terkunci, folio otomatis, dan interpolasi variabel master.
- [ ] **T1.3 Konfigurasi API global:** Form base URL, parameter global wilayah/tahun,
  referensi kredensial lokal, dan validasi konfigurasi.

### Fase 2 — Tabel Statistik Terikat API

- [x] **T2.1 Slot tabel API & Table Workbench:** Katalog Bolata, parser defensif,
  sisipkan tabel ke halaman, edit sel/header, urutan baris/kolom, format angka,
  group header, visibilitas, baris total, serta transform rules aman saat sync.
- [x] **T2.2 Renderer & auto-split B5:** Render header bertingkat, lanjutkan tabel ke
  halaman berikut, ulang kolom kunci, dan letakkan notes/sources pada fragmen akhir.
- [x] **T2.15 Paritas visual tabel BPS:** Warna/band header, nomor kolom, baris belang,
  baris total gabungan, caption bilingual bergaris bawah, alignment otomatis, dan
  migrasi preset lama ke versi 2.
- [x] **T2.16 Subbab bertahan & tipografi:** Blok Subbab tidak terhapus saat dataset
  diterapkan, ukuran turun ke ±11 pt, dan tabel diletakkan di bawah Subbab.
- [x] **T2.17 Tata letak baku & tambah halaman:** Kolom pertama rata kiri, kolom lain
  dan header rata tengah, lebar kolom/tinggi baris adaptif, tombol Tambah halaman.
- [x] **T2.18 Maksimal 3 kolom per halaman:** Tabel lanjutan otomatis di halaman
  terpisah dengan kolom kunci diulang; blok baru tidak menimpa Subbab.
- [x] **T2.19 Navigasi scroll:** Wheel = pindah halaman, Ctrl+wheel = zoom.
- [x] **T2.20 Gaya halaman lanjutan tabel:** Label `Lanjutan Tabel/Continued Table`,
  kolom kunci diulang, catatan/sumber dua kolom hanya di fragmen akhir.

### Fase 3 — Narasi dan Daftar Otomatis

- [ ] **T3.1 Narasi bilingual dan interpolasi:** Editor dua kolom ID/EN dan resolver
  placeholder `{{key}}` dari parameter/payload API.
- [ ] **T3.2 Auto-TOC:** Daftar Isi, Daftar Tabel, dan Daftar Gambar memakai hasil
  pagination dan folio aktual.

### Fase 4 — Binding Data pada Kanvas Visual

- [ ] **T4.1 Binding teks/grafik Konva:** Isi node visual dari endpoint atau parameter
  template tanpa update store pada frame drag/transform.

### Fase 5 — Template dan PDF

- [ ] **T5.1 Simpan/muat template JSON:** Round-trip template berversi tanpa kredensial
  rahasia dan dengan validasi payload/cache.
- [ ] **T5.2 PDF B5 siap cetak:** Gabungkan halaman visual dan hasil layout buku menjadi
  PDF vektor `176 × 250 mm`.

## Catatan Teknis

- Model API dan visual bertipe ada di `src/types/book.ts`; tidak memakai `any`.
- `StatisticalTableBlock` menyimpan data raw terstruktur dan `TableTransformRules`
  menyimpan override editor agar sinkronisasi API tidak menghapus perapian user.
- Template tabel BPS menyimpan presentasi (font, warna, baris belang) dan metadata
  subbab pada `TableTransformRules` agar tetap aman saat Sync API.
- Nomor tabel dihitung dari `subchapterNumber` dan urutan tabel, sedangkan daftar tabel
  dibangun dari halaman fisik yang memuat `StatisticalTableBlock`.
- Template halaman menyimpan `templateKind`; pemilihan dataset memakai template tabel
  kosong yang aktif atau membuat halaman tabel baru agar satu halaman berisi satu tabel.
- Template editor di-auto-save ke `localStorage` dengan key
  `inbook-editor-template-v1`; history dan state UI sementara tidak disimpan.
- `bolataApi.ts` memakai proxy `/api-bolata` dan melakukan normalisasi defensif untuk
  array, `data`, `rows`, `items`, `datasets`, `result`, dan `results`.
- `ApiDataSourceConfig.authHeader.credentialRef` harus menunjuk ke secret lokal; jangan
  simpan nilai Authorization/API key di template.
- Koordinat kanvas memakai pt @72 DPI; ukuran dan margin buku memakai mm. B5 disediakan
  sebagai `499 × 709 pt` dan konversi harus eksplisit.
- Halaman dan master saat ini berada di `useEditorStore`; sinkronisasi ke template
  proyek serta save/load JSON belum dibuat.
- Editor Konva dipakai untuk kover/pembatas/infografis, bukan untuk merender ratusan
  halaman tabel.
- Renderer harus menjaga bahwa cache payload tidak menggantikan sumber API dan dapat
  memberi status stale/error saat sinkronisasi kelak dibuat.
- Jalankan `npm run build` dan `npm run lint` setelah perubahan; warning lint React dan
  batas ukuran bundle pernah tercatat.

## Handover Berikutnya

> Baca `AGENTS.md`, `PRD.md`, dan `src/types/book.ts`. Kerjakan hanya
> `T2.3 Persistensi Template & Sinkronisasi Proyek`; pertahankan transform rules
> pada round-trip JSON dan tambahkan validasi skema saat load.
