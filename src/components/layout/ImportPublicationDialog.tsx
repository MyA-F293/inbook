import {
  AlertCircle,
  CheckCircle2,
  FileImage,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  parseAndValidateProjectJson,
} from '@/lib/projectPersistence';
import {
  importDocxPublication,
  importPdfPublication,
  importTextPublication,
  inspectPdfFile,
  parsePageRange,
  type PdfImportMode,
  type PdfInspectionResult,
  type PublicationImportProgress,
} from '@/lib/publicationImport';
import { importSpreadsheetFile } from '@/lib/spreadsheetImport';
import { useEditorStore } from '@/store/useEditorStore';

type FileKind = 'pdf' | 'docx' | 'text' | 'spreadsheet' | 'project' | 'unknown';

const detectFileKind = (filename: string): FileKind => {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.txt') || lower.endsWith('.md')) return 'text';
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    return 'spreadsheet';
  }
  if (lower.endsWith('.json')) return 'project';
  return 'unknown';
};

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const PDF_MODES: Array<{
  id: PdfImportMode;
  title: string;
  description: string;
  badge?: string;
  icon: typeof Type;
}> = [
  {
    id: 'smart-editable',
    title: 'Desain Asli + Teks Dapat Diedit',
    description:
      'Mempertahankan foto kover, pita oranye, warna header tabel, logo, dan garis persis seperti PDF asli (terkunci di latar) sambil menjadikan seluruh teks dapat diklik & diedit dengan warna dan tebal/miring aslinya.',
    badge: 'Disarankan',
    icon: Layers,
  },
  {
    id: 'visual-page',
    title: 'Halaman Visual Penuh (100% Identik)',
    description:
      'Merender seluruh halaman PDF pada resolusi HD persis 100% seperti aslinya (terkunci di latar) agar Anda bisa menimpa atau menambahkan teks, kotak, grafik, dan tabel baru di atasnya.',
    icon: FileImage,
  },
  {
    id: 'editable-text',
    title: 'Hanya Teks Bersih (Tanpa Latar Grafis)',
    description:
      'Mengekstrak teks saja ke atas kertas putih B5 tanpa gambar/desain latar — cocok bila Anda ingin menata ulang isi ke Master Page baru.',
    icon: Type,
  },
];

export function ImportPublicationDialog() {
  const closeImportPublication = useEditorStore(
    (s) => s.closeImportPublication,
  );
  const importPublicationPages = useEditorStore(
    (s) => s.importPublicationPages,
  );
  const showToast = useEditorStore((s) => s.showToast);

  const pages = useEditorStore((s) => s.pages);
  const isSingleBlankDoc =
    pages.length === 1 && pages[0].localElements.length === 0;

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileKind, setFileKind] = useState<FileKind>('unknown');
  const [inspecting, setInspecting] = useState(false);
  const [pdfInfo, setPdfInfo] = useState<PdfInspectionResult | null>(null);
  const [pdfMode, setPdfMode] = useState<PdfImportMode>('smart-editable');
  const [pageRangeInput, setPageRangeInput] = useState('1-20');
  const [destination, setDestination] = useState<'append' | 'replace'>(
    isSingleBlankDoc ? 'replace' : 'append',
  );
  const [applyMaster, setApplyMaster] = useState(false);
  const [skipBlankPages, setSkipBlankPages] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<PublicationImportProgress | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !importing) {
        event.preventDefault();
        closeImportPublication();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeImportPublication, importing]);

  const handleSelectFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setPdfInfo(null);

    const kind = detectFileKind(file.name);
    setSelectedFile(file);
    setFileKind(kind);

    if (kind === 'unknown') {
      setErrorMsg(
        'Format file belum didukung. Pilih file .pdf, .docx, .txt, .md, .xlsx, .csv, atau .inbook.json.',
      );
      return;
    }

    if (kind === 'docx' || kind === 'text') {
      setApplyMaster(true);
      return;
    }

    if (kind === 'pdf') {
      setApplyMaster(false);
      setInspecting(true);
      try {
        const info = await inspectPdfFile(file);
        setPdfInfo(info);
        if (info.pageCount <= 25) {
          setPageRangeInput(`1-${info.pageCount}`);
        } else {
          setPageRangeInput(`1-${Math.min(20, info.pageCount)}`);
        }
      } catch (error) {
        setErrorMsg(
          error instanceof Error
            ? `Gagal membaca PDF: ${error.message}`
            : 'Gagal membaca struktur file PDF.',
        );
      } finally {
        setInspecting(false);
      }
    }
  };

  const parsedPdfPages = pdfInfo
    ? parsePageRange(pageRangeInput, pdfInfo.pageCount)
    : [];

  const handleStartImport = async () => {
    if (!selectedFile || importing) return;
    setErrorMsg(null);
    setImporting(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const store = useEditorStore.getState();

      if (fileKind === 'project') {
        const text = await selectedFile.text();
        const project = parseAndValidateProjectJson(text);
        store.loadProject(project);
        closeImportPublication();
        showToast(`Proyek "${selectedFile.name}" berhasil dibuka.`, 'success');
        return;
      }

      if (fileKind === 'spreadsheet') {
        const table = await importSpreadsheetFile(selectedFile);
        store.insertTableBlock(table);
        closeImportPublication();
        showToast(
          `Tabel "${table.titleId}" (${table.rows.length} baris) berhasil diimpor.`,
          'success',
        );
        return;
      }

      if (fileKind === 'pdf') {
        if (parsedPdfPages.length === 0) {
          throw new Error(
            'Rentang halaman kosong atau tidak valid. Contoh: 1-10 atau 1, 3, 9-12.',
          );
        }
        const result = await importPdfPublication(
          selectedFile,
          {
            mode: pdfMode,
            pageNumbers: parsedPdfPages,
            applyMaster,
            skipBlankPages,
            sections: pdfInfo?.sections,
            signal: controller.signal,
          },
          (step) => setProgress(step),
        );
        if (result.pages.length === 0) {
          throw new Error(
            'Semua halaman pada rentang pilihan kosong. Matikan opsi "Lewati halaman kosong" atau pilih rentang halaman lain.',
          );
        }
        importPublicationPages(result.pages, {
          mode: destination,
          title: result.title,
        });
        const skippedNote = result.summary.skippedBlankCount
          ? `, ${result.summary.skippedBlankCount} hal. kosong dilewati`
          : '';
        showToast(
          `Berhasil mengimpor ${result.summary.pageCount} halaman PDF (${result.summary.textCount} blok teks editable${skippedNote}).`,
          'success',
        );
        return;
      }

      if (fileKind === 'docx') {
        setProgress({
          current: 1,
          total: 1,
          label: 'Mengonversi dokumen Word (.docx) menjadi halaman B5...',
        });
        const result = await importDocxPublication(selectedFile, {
          applyMaster,
        });
        importPublicationPages(result.pages, {
          mode: destination,
          title: result.title,
        });
        showToast(
          `Berhasil mengimpor Word: ${result.summary.pageCount} halaman, ${result.summary.textCount} blok teks, ${result.summary.tableCount} tabel BPS.`,
          'success',
        );
        return;
      }

      if (fileKind === 'text') {
        setProgress({
          current: 1,
          total: 1,
          label: 'Memformat naskah teks menjadi halaman B5...',
        });
        const result = await importTextPublication(selectedFile, {
          applyMaster,
        });
        importPublicationPages(result.pages, {
          mode: destination,
          title: result.title,
        });
        showToast(
          `Berhasil mengimpor naskah: ${result.summary.pageCount} halaman (${result.summary.textCount} blok teks).`,
          'success',
        );
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setErrorMsg(
          error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat mengimpor file.',
        );
      } else {
        setErrorMsg('Impor dibatalkan.');
      }
    } finally {
      setImporting(false);
      setProgress(null);
      abortRef.current = null;
    }
  };

  const canSubmit =
    Boolean(selectedFile) &&
    fileKind !== 'unknown' &&
    !inspecting &&
    !importing &&
    (fileKind !== 'pdf' || (Boolean(pdfInfo) && parsedPdfPages.length > 0));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-5 backdrop-blur-xs dark:bg-black/65">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Impor File Publikasi"
        className="flex max-h-[min(700px,92vh)] w-[min(680px,94vw)] flex-col overflow-hidden rounded-xl border border-border bg-panel shadow-[var(--shadow-dialog)]"
      >
        <header className="flex h-13 shrink-0 items-center gap-3 border-b border-border px-4">
          <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-primary/30 bg-primary/14 text-primary">
            <FileUp className="size-4 stroke-[1.75]" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xs font-semibold text-foreground">
              Impor File Publikasi untuk Diedit
            </h2>
            <p className="text-[10.5px] text-muted-foreground">
              Mendukung PDF publikasi, Microsoft Word (.docx), teks/Markdown (.txt, .md), Excel/CSV, dan proyek .inbook.json
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={importing}
            aria-label="Tutup dialog impor"
            onClick={closeImportPublication}
          >
            <X className="size-4" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {/* File Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!importing) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (!importing) {
                void handleSelectFile(e.dataTransfer.files?.[0]);
              }
            }}
            onClick={() => !importing && fileInputRef.current?.click()}
            className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
              isDragging
                ? 'border-primary bg-primary/10'
                : 'border-border bg-background/55 hover:border-primary/50 hover:bg-background/85'
            } ${importing ? 'pointer-events-none opacity-60' : ''}`}
          >
            <div className="grid size-10 place-items-center rounded-xl border border-border bg-panel text-primary shadow-xs">
              {inspecting ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <FileUp className="size-5 stroke-[1.75]" />
              )}
            </div>
            {selectedFile ? (
              <div className="mt-2.5 space-y-0.5">
                <p className="text-xs font-semibold text-foreground">
                  {selectedFile.name}
                </p>
                <p className="font-mono text-[10.5px] text-muted-foreground">
                  {formatFileSize(selectedFile.size)}
                  {pdfInfo
                    ? ` · ${pdfInfo.pageCount} halaman · ${pdfInfo.pageWidthMm} × ${pdfInfo.pageHeightMm} mm`
                    : ''}
                  {' · Klik untuk ganti file'}
                </p>
              </div>
            ) : (
              <div className="mt-2.5 space-y-1">
                <p className="text-xs font-medium text-foreground">
                  Seret & lepaskan file publikasi ke sini, atau klik untuk memilih
                </p>
                <p className="text-[10.5px] text-muted-foreground">
                  PDF (.pdf) · Word (.docx) · Markdown/Teks (.md, .txt) · Excel/CSV · Proyek (.inbook.json)
                </p>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,.xlsx,.xls,.csv,.json,.inbook.json"
              hidden
              onChange={(e) => {
                void handleSelectFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] text-destructive">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* PDF Options */}
          {fileKind === 'pdf' && pdfInfo && (
            <div className="space-y-4">
              {/* Preview + Page Range */}
              <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-background/50 p-3 sm:flex-row">
                {pdfInfo.previewDataUrl && (
                  <div className="flex shrink-0 flex-col items-center gap-1">
                    <img
                      src={pdfInfo.previewDataUrl}
                      alt="Pratinjau halaman 1 PDF"
                      className="h-28 w-20 rounded-md border border-border object-cover shadow-xs"
                    />
                    <span className="font-mono text-[9.5px] text-muted-foreground">
                      Hal. 1
                    </span>
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2.5">
                  <div>
                    <label
                      htmlFor="pdf-page-range"
                      className="mb-1 block text-[11px] font-semibold text-foreground"
                    >
                      Pilih Rentang Halaman PDF
                    </label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="pdf-page-range"
                        value={pageRangeInput}
                        disabled={importing}
                        onChange={(e) => setPageRangeInput(e.target.value)}
                        placeholder="Contoh: 1-10 atau 1, 3, 45-55"
                        className="h-7 font-mono text-[11px]"
                      />
                      <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground">
                        {parsedPdfPages.length} / {pdfInfo.pageCount} hal
                      </span>
                    </div>
                  </div>

                  {/* Preset chips & auto-detected chapters */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => setPageRangeInput(`1-${pdfInfo.pageCount}`)}
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                        pageRangeInput.trim() === `1-${pdfInfo.pageCount}`
                          ? 'border-primary/60 bg-primary/14 text-primary'
                          : 'border-border/80 bg-panel text-muted-foreground hover:border-primary/40 hover:text-foreground'
                      }`}
                    >
                      Semua ({pdfInfo.pageCount} hal)
                    </button>
                    {pdfInfo.pageCount > 20 && (
                      <button
                        type="button"
                        disabled={importing}
                        onClick={() =>
                          setPageRangeInput(`1-${Math.min(20, pdfInfo.pageCount)}`)
                        }
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                          pageRangeInput.trim() === `1-${Math.min(20, pdfInfo.pageCount)}`
                            ? 'border-primary/60 bg-primary/14 text-primary'
                            : 'border-border/80 bg-panel text-muted-foreground hover:border-primary/40 hover:text-foreground'
                        }`}
                      >
                        Hal. 1–20
                      </button>
                    )}
                    {pdfInfo.pageCount > 50 && (
                      <button
                        type="button"
                        disabled={importing}
                        onClick={() =>
                          setPageRangeInput(`1-${Math.min(50, pdfInfo.pageCount)}`)
                        }
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                          pageRangeInput.trim() === `1-${Math.min(50, pdfInfo.pageCount)}`
                            ? 'border-primary/60 bg-primary/14 text-primary'
                            : 'border-border/80 bg-panel text-muted-foreground hover:border-primary/40 hover:text-foreground'
                        }`}
                      >
                        Hal. 1–50
                      </button>
                    )}
                  </div>

                  {pdfInfo.sections.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[10px] font-medium text-muted-foreground">
                        Bab & bagian terdeteksi otomatis ({pdfInfo.sections.length}):
                      </p>
                      <div className="flex max-h-22 flex-wrap gap-1 overflow-y-auto pr-0.5">
                        {pdfInfo.sections.map((sec) => {
                          const rangeStr = `${sec.startPage}-${sec.endPage}`;
                          const active = pageRangeInput.trim() === rangeStr;
                          return (
                            <button
                              key={sec.id}
                              type="button"
                              disabled={importing}
                              title={`${sec.label} (Hal. PDF ${rangeStr}) · Shift+Klik untuk menambahkan ke rentang`}
                              onClick={(e) => {
                                if (e.shiftKey || e.ctrlKey || e.metaKey) {
                                  const trimmed = pageRangeInput.trim();
                                  setPageRangeInput(
                                    trimmed ? `${trimmed}, ${rangeStr}` : rangeStr,
                                  );
                                } else {
                                  setPageRangeInput(rangeStr);
                                }
                              }}
                              className={`rounded-md border px-2 py-0.5 text-[10px] transition-colors ${
                                active
                                  ? 'border-primary/60 bg-primary/14 font-medium text-primary'
                                  : 'border-border/80 bg-panel text-foreground/80 hover:border-primary/40 hover:text-foreground'
                              }`}
                            >
                              <span>{sec.shortLabel}</span>
                              <span className="ml-1 font-mono text-[9px] text-muted-foreground">
                                {sec.startPage}–{sec.endPage}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <label className="flex cursor-pointer items-center gap-1.5 pt-0.5 text-[10.5px] text-muted-foreground hover:text-foreground">
                    <input
                      type="checkbox"
                      checked={skipBlankPages}
                      disabled={importing}
                      onChange={(e) => setSkipBlankPages(e.target.checked)}
                      className="size-3.5 rounded accent-primary"
                    />
                    <span>Lewati halaman kosong (pemisah genap/ganjil)</span>
                  </label>

                  {parsedPdfPages.length > 80 && (
                    <p className="text-[10px] leading-relaxed text-amber-600 dark:text-amber-400">
                      Impor besar ({parsedPdfPages.length} halaman): resolusi latar otomatis dioptimalkan agar tetap tajam & ringan di memori browser.
                    </p>
                  )}
                </div>
              </div>

              {/* PDF Import Mode */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-foreground">
                  Mode Konversi ke Kanvas B5
                </p>
                <div className="grid gap-2">
                  {PDF_MODES.map((option) => {
                    const Icon = option.icon;
                    const active = pdfMode === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={importing}
                        onClick={() => setPdfMode(option.id)}
                        className={`flex items-start gap-3 rounded-lg border p-2.5 text-left transition-colors ${
                          active
                            ? 'border-primary/60 bg-primary/10'
                            : 'border-border/80 bg-background/45 hover:bg-accent/50'
                        }`}
                      >
                        <span
                          className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border ${
                            active
                              ? 'border-primary/40 bg-primary/18 text-primary'
                              : 'border-border bg-panel text-muted-foreground'
                          }`}
                        >
                          <Icon className="size-3.5 stroke-[1.75]" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[11.5px] font-semibold text-foreground">
                              {option.title}
                            </span>
                            {option.badge && (
                              <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[9.5px] font-medium text-primary">
                                {option.badge}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted-foreground">
                            {option.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Info card for DOCX / TXT / MD */}
          {(fileKind === 'docx' || fileKind === 'text') && selectedFile && (
            <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-background/50 p-3 text-[11px] text-muted-foreground">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
              <div className="space-y-1">
                <p className="font-semibold text-foreground">
                  {fileKind === 'docx'
                    ? 'Impor Naskah & Tabel Word (.docx)'
                    : 'Impor Naskah Teks / Markdown'}
                </p>
                <p className="leading-relaxed">
                  {fileKind === 'docx'
                    ? 'Seluruh judul bab, subbab, paragraf, dan tabel Word akan otomatis dipaginasi ke halaman B5 BPS. Tabel Word akan dikonversi menjadi tabel BPS native yang dapat diedit penuh.'
                    : 'Judul (# / ## / subbab 1.1) dan paragraf akan otomatis disusun ke halaman B5 yang dapat langsung diedit dan terindeks ke Daftar Isi.'}
                </p>
              </div>
            </div>
          )}

          {/* Info card for spreadsheet or project */}
          {(fileKind === 'spreadsheet' || fileKind === 'project') && selectedFile && (
            <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-background/50 p-3 text-[11px] text-muted-foreground">
              <FileText className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">
                  {fileKind === 'project'
                    ? 'File Proyek inbook (.inbook.json)'
                    : 'File Tabel Spreadsheet (Excel / CSV)'}
                </p>
                <p className="mt-0.5 leading-relaxed">
                  {fileKind === 'project'
                    ? 'Klik Impor untuk langsung memuat seluruh halaman, Master Page, dan tabel dari file proyek ini.'
                    : 'Klik Impor untuk langsung memasukkan data spreadsheet menjadi blok tabel BPS editable di halaman aktif.'}
                </p>
              </div>
            </div>
          )}

          {/* Destination & Master Page options for PDF/DOCX/TXT */}
          {(fileKind === 'pdf' || fileKind === 'docx' || fileKind === 'text') &&
            selectedFile && (
              <div className="grid gap-3 rounded-xl border border-border/80 bg-background/45 p-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-[10.5px] font-semibold text-foreground">
                    Tujuan Impor
                  </p>
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-border/80 bg-panel p-0.5">
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => setDestination('append')}
                      className={`h-7 rounded-md text-[10.5px] font-medium transition-colors ${
                        destination === 'append'
                          ? 'bg-primary/16 text-primary'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Tambahkan Halaman
                    </button>
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => setDestination('replace')}
                      className={`h-7 rounded-md text-[10.5px] font-medium transition-colors ${
                        destination === 'replace'
                          ? 'bg-primary/16 text-primary'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Ganti Dokumen
                    </button>
                  </div>
                </div>

                <div className="flex flex-col justify-center">
                  <label className="flex cursor-pointer items-start gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={applyMaster}
                      disabled={importing}
                      onChange={(e) => setApplyMaster(e.target.checked)}
                      className="mt-0.5 size-3.5 rounded accent-primary"
                    />
                    <span>
                      <span className="block font-medium text-foreground">
                        Terapkan Master Page B5 BPS
                      </span>
                      <span className="block text-[10px] text-muted-foreground">
                        Tambahkan header & nomor halaman Master B secara otomatis
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            )}

          {/* Progress Bar */}
          {importing && progress && (
            <div className="space-y-1.5 rounded-lg border border-primary/30 bg-primary/8 p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1.5 font-medium text-foreground">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  {progress.label}
                </span>
                <span className="font-mono text-[10.5px] tabular-nums text-primary">
                  {Math.round((progress.current / Math.max(progress.total, 1)) * 100)}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/80">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-150"
                  style={{
                    width: `${Math.round(
                      (progress.current / Math.max(progress.total, 1)) * 100,
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-background/40 px-4 py-2.5">
          <p className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
            <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Semua hasil impor dapat di-Undo (Ctrl+Z) kapan saja</span>
          </p>
          <div className="flex items-center gap-2">
            {importing ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => abortRef.current?.abort()}
              >
                Batalkan
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={closeImportPublication}
              >
                Tutup
              </Button>
            )}
            <Button
              size="sm"
              disabled={!canSubmit}
              onClick={() => void handleStartImport()}
              className="gap-1.5"
            >
              {importing ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Mengimpor...</span>
                </>
              ) : (
                <>
                  <FileUp className="size-3.5" />
                  <span>
                    {fileKind === 'pdf' && parsedPdfPages.length > 0
                      ? `Impor ${parsedPdfPages.length} Halaman`
                      : 'Impor & Edit'}
                  </span>
                </>
              )}
            </Button>
          </div>
        </footer>
      </section>
    </div>
  );
}
