import {
  BookMarked,
  Check,
  Copy,
  Globe2,
  KeyRound,
  Save,
  Settings2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useEditorStore } from '@/store/useEditorStore';
import type { ProjectSettings } from '@/types/document';

const AVAILABLE_TOKENS = [
  { token: '{{book_title_id}}', label: 'Judul Buku (ID)' },
  { token: '{{book_title_en}}', label: 'Judul Buku (EN)' },
  { token: '{{region_name}}', label: 'Wilayah (ID)' },
  { token: '{{region_name_en}}', label: 'Wilayah (EN)' },
  { token: '{{year}}', label: 'Tahun Publikasi' },
  { token: '{{volume}}', label: 'Volume' },
  { token: '{{catalog_number}}', label: 'Nomor Katalog' },
  { token: '{{issn}}', label: 'ISSN' },
  { token: '{{publication_number}}', label: 'No. Publikasi' },
  { token: '{{publisher_id}}', label: 'Penerbit (ID)' },
  { token: '{{publisher_en}}', label: 'Penerbit (EN)' },
  { token: '{{bab}}', label: 'Judul Bab Aktif' },
  { token: '{{chapter_name_en}}', label: 'Judul Bab (EN)' },
  { token: '{{folio}}', label: 'Nomor Halaman' },
] as const;

export function ProjectSettingsDialog() {
  const settings = useEditorStore((s) => s.projectSettings);
  const closeSettings = useEditorStore((s) => s.closeSettings);
  const updateProjectSettings = useEditorStore((s) => s.updateProjectSettings);
  const showToast = useEditorStore((s) => s.showToast);

  const [draft, setDraft] = useState<ProjectSettings>(() => ({ ...settings }));
  const [tab, setTab] = useState<'metadata' | 'api'>('metadata');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeSettings();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeSettings]);

  const setField = <K extends keyof ProjectSettings>(
    key: K,
    value: ProjectSettings[K],
  ) => setDraft((prev) => ({ ...prev, [key]: value }));

  const handleSave = () => {
    updateProjectSettings(draft);
    closeSettings();
    showToast('Pengaturan buku & parameter global diperbarui.', 'success');
  };

  const handleCopyToken = (token: string) => {
    void navigator.clipboard?.writeText(token);
    setCopiedToken(token);
    window.setTimeout(() => setCopiedToken(null), 1400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-6 backdrop-blur-xs dark:bg-black/65">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Pengaturan Buku dan API"
        className="flex max-h-[min(680px,90vh)] w-[min(700px,94vw)] flex-col overflow-hidden rounded-xl border border-border bg-panel shadow-[var(--shadow-dialog)]"
      >
        <header className="flex h-13 shrink-0 items-center gap-3 border-b border-border px-4">
          <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-primary/30 bg-primary/14 text-primary">
            <Settings2 className="size-4 stroke-[1.75]" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xs font-semibold text-foreground">
              Pengaturan Publikasi & API
            </h2>
            <p className="text-[10.5px] text-muted-foreground">
              Parameter global otomatis diinterpolasi ke Master Page & blok teks
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={closeSettings}
            aria-label="Tutup pengaturan"
            className="text-muted-foreground hover:text-foreground"
          >
            <X />
          </Button>
        </header>

        <div className="flex shrink-0 items-center gap-1 border-b border-border/80 bg-background/35 px-4 py-2">
          <Button
            variant={tab === 'metadata' ? 'secondary' : 'ghost'}
            size="xs"
            onClick={() => setTab('metadata')}
          >
            <BookMarked /> Metadata Publikasi
          </Button>
          <Button
            variant={tab === 'api' ? 'secondary' : 'ghost'}
            size="xs"
            onClick={() => setTab('api')}
          >
            <Globe2 /> Konfigurasi API
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {tab === 'metadata' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>Judul Publikasi (ID)</span>
                  <Input
                    value={draft.titleId}
                    onChange={(e) => setField('titleId', e.target.value)}
                    className="h-8 text-xs"
                  />
                </label>
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>Publication Title (EN)</span>
                  <Input
                    value={draft.titleEn}
                    onChange={(e) => setField('titleEn', e.target.value)}
                    className="h-8 text-xs italic"
                  />
                </label>
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>Nama Wilayah (ID)</span>
                  <Input
                    value={draft.regionName}
                    onChange={(e) => setField('regionName', e.target.value)}
                    className="h-8 text-xs"
                  />
                </label>
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>Region Name (EN)</span>
                  <Input
                    value={draft.regionNameEn}
                    onChange={(e) => setField('regionNameEn', e.target.value)}
                    className="h-8 text-xs italic"
                  />
                </label>
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>Tahun Publikasi</span>
                  <Input
                    value={draft.year}
                    onChange={(e) => setField('year', e.target.value)}
                    className="h-8 font-mono text-xs tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>Volume</span>
                  <Input
                    value={draft.volume}
                    onChange={(e) => setField('volume', e.target.value)}
                    className="h-8 text-xs"
                  />
                </label>
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>Nomor Katalog</span>
                  <Input
                    value={draft.catalogNumber}
                    onChange={(e) => setField('catalogNumber', e.target.value)}
                    className="h-8 font-mono text-xs tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>ISSN</span>
                  <Input
                    value={draft.issn}
                    onChange={(e) => setField('issn', e.target.value)}
                    className="h-8 font-mono text-xs tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>Nomor Publikasi</span>
                  <Input
                    value={draft.publicationNumber}
                    onChange={(e) => setField('publicationNumber', e.target.value)}
                    className="h-8 font-mono text-xs tabular-nums"
                  />
                </label>
                <div />
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>Penerbit (ID)</span>
                  <Input
                    value={draft.publisherId}
                    onChange={(e) => setField('publisherId', e.target.value)}
                    className="h-8 text-xs"
                  />
                </label>
                <label className="space-y-1 text-[10.5px] font-medium text-muted-foreground">
                  <span>Publisher (EN)</span>
                  <Input
                    value={draft.publisherEn}
                    onChange={(e) => setField('publisherEn', e.target.value)}
                    className="h-8 text-xs italic"
                  />
                </label>
              </div>

              <div className="rounded-lg border border-border/80 bg-background/45 p-3">
                <p className="mb-2 text-[11px] font-semibold text-foreground/90">
                  Variabel Dinamis Tersedia
                </p>
                <p className="mb-2.5 text-[10.5px] text-muted-foreground">
                  Klik token untuk menyalin lalu tempelkan pada teks di Master Page
                  atau narasi halaman.
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {AVAILABLE_TOKENS.map(({ token, label }) => {
                    const isCopied = copiedToken === token;
                    return (
                      <button
                        key={token}
                        type="button"
                        onClick={() => handleCopyToken(token)}
                        className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-panel px-2 py-1.5 text-left transition-colors hover:border-primary/40 hover:bg-accent/45"
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-mono text-[10px] text-primary">
                            {token}
                          </span>
                          <span className="block truncate text-[9.5px] text-muted-foreground">
                            {label}
                          </span>
                        </div>
                        {isCopied ? (
                          <Check className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="size-3 shrink-0 text-muted-foreground" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <label className="block space-y-1 text-[10.5px] font-medium text-muted-foreground">
                <span>Base URL API Data Statistik (Bolata / BPS)</span>
                <Input
                  value={draft.apiBaseUrl}
                  onChange={(e) => setField('apiBaseUrl', e.target.value)}
                  placeholder="/api-bolata atau https://..."
                  className="h-8 font-mono text-xs"
                />
                <span className="block text-[10px] font-normal text-muted-foreground/85">
                  Default <code className="font-mono">/api-bolata</code> memakai
                  proxy Vite lokal. Anda dapat mengarahkan ke endpoint server lain
                  bila dibutuhkan.
                </span>
              </label>

              <label className="block space-y-1 text-[10.5px] font-medium text-muted-foreground">
                <span>Referensi Kredensial Lokal (credentialRef)</span>
                <Input
                  value={draft.apiCredentialRef}
                  onChange={(e) => setField('apiCredentialRef', e.target.value)}
                  placeholder="BOLATA_API_TOKEN"
                  className="h-8 font-mono text-xs"
                />
              </label>

              <div className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-background/50 p-3 text-[11px] text-muted-foreground">
                <KeyRound className="mt-0.5 size-4 shrink-0 stroke-[1.75] text-primary" />
                <p className="leading-relaxed">
                  Demi keamanan template, file proyek{' '}
                  <code className="font-mono text-foreground">.inbook.json</code>{' '}
                  hanya menyimpan nama referensi kredensial (<code className="font-mono">apiCredentialRef</code>),
                  tidak pernah menyimpan token atau API key mentah.
                </p>
              </div>
            </div>
          )}
        </div>

        <footer className="flex h-12 shrink-0 items-center justify-end gap-2 border-t border-border bg-panel px-4">
          <Button variant="ghost" size="sm" onClick={closeSettings}>
            Batal
          </Button>
          <Button variant="default" size="sm" onClick={handleSave}>
            <Save /> Simpan Pengaturan
          </Button>
        </footer>
      </section>
    </div>
  );
}
