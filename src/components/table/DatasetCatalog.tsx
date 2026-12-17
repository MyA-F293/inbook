import {
  ArrowRight,
  Building2,
  Database,
  LoaderCircle,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  fetchBolataCatalog,
  fetchBolataDataset,
  type BolataDataset,
  type BolataDatasetType,
} from '@/services/bolataApi';
import { useEditorStore } from '@/store/useEditorStore';

type TypeFilter = 'all' | BolataDatasetType;

const TYPE_META: Record<
  BolataDatasetType,
  { label: string; short: string; badgeClass: string }
> = {
  bda: {
    label: 'BDA',
    short: 'BDA',
    badgeClass:
      'border-orange-500/35 bg-orange-500/12 text-orange-700 dark:text-orange-300',
  },
  kda: {
    label: 'KDA',
    short: 'KDA',
    badgeClass:
      'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300',
  },
  reguler: {
    label: 'Reguler',
    short: 'REG',
    badgeClass:
      'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
};

const PAGE_BATCH = 80;

export function DatasetCatalog({ onClose }: { onClose: () => void }) {
  const [datasets, setDatasets] = useState<BolataDataset[]>([]);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [skpdFilter, setSkpdFilter] = useState<string>('all');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_BATCH);
  const [loading, setLoading] = useState(true);
  const [fetchingUid, setFetchingUid] = useState<string | null>(null);
  const [error, setError] = useState('');

  const apiBaseUrl = useEditorStore((s) => s.projectSettings.apiBaseUrl);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !fetchingUid) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, fetchingUid]);

  useEffect(() => {
    let active = true;
    fetchBolataCatalog(apiBaseUrl)
      .then((items) => {
        if (active) setDatasets(items);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error ? reason.message : 'Gagal memuat katalog',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiBaseUrl]);

  const typeCounts = useMemo(() => {
    const counts = { all: datasets.length, bda: 0, kda: 0, reguler: 0 };
    for (const d of datasets) {
      counts[d.datasetType] += 1;
    }
    return counts;
  }, [datasets]);

  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const d of datasets) {
      if (d.year) set.add(d.year);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [datasets]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const d of datasets) {
      if (d.category) set.add(d.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [datasets]);

  const availableSkpds = useMemo(() => {
    const set = new Set<string>();
    for (const d of datasets) {
      if (d.skpd) set.add(d.skpd);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [datasets]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return datasets.filter((dataset) => {
      if (typeFilter !== 'all' && dataset.datasetType !== typeFilter) {
        return false;
      }
      if (yearFilter !== 'all' && String(dataset.year ?? '') !== yearFilter) {
        return false;
      }
      if (
        categoryFilter !== 'all' &&
        (dataset.category ?? '') !== categoryFilter
      ) {
        return false;
      }
      if (skpdFilter !== 'all' && (dataset.skpd ?? '') !== skpdFilter) {
        return false;
      }
      if (!normalized) return true;
      return `${dataset.id} ${dataset.title} ${dataset.titleEn ?? ''} ${dataset.category ?? ''} ${dataset.skpd ?? ''} ${dataset.year ?? ''} ${dataset.datasetType}`
        .toLowerCase()
        .includes(normalized);
    });
  }, [datasets, query, typeFilter, yearFilter, categoryFilter, skpdFilter]);

  const hasActiveFilters =
    query.trim() !== '' ||
    typeFilter !== 'all' ||
    yearFilter !== 'all' ||
    categoryFilter !== 'all' ||
    skpdFilter !== 'all';

  const resetFilters = () => {
    setQuery('');
    setTypeFilter('all');
    setYearFilter('all');
    setCategoryFilter('all');
    setSkpdFilter('all');
    setVisibleLimit(PAGE_BATCH);
  };

  const visibleDatasets = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit],
  );

  const insertDataset = async (dataset: BolataDataset) => {
    setFetchingUid(dataset.uid);
    setError('');
    try {
      const table = await fetchBolataDataset(dataset, apiBaseUrl);
      useEditorStore.getState().insertTableBlock(table);
      onClose();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Gagal mengambil dataset',
      );
    } finally {
      setFetchingUid(null);
    }
  };

  const selectClass =
    'h-7 max-w-[190px] rounded-md border border-border bg-background px-2 text-[11px] text-foreground outline-none focus:border-primary';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-6 backdrop-blur-xs dark:bg-black/65">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Katalog Dataset Bolata"
        className="flex h-[min(720px,92vh)] w-[min(860px,95vw)] flex-col overflow-hidden rounded-xl border border-border bg-panel shadow-[var(--shadow-dialog)]"
      >
        <header className="flex h-13 shrink-0 items-center gap-3 border-b border-border px-4">
          <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-primary/30 bg-primary/14 text-primary">
            <Database className="size-4 stroke-[1.75]" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xs font-semibold text-foreground">
              Katalog Dataset Bolata
            </h2>
            <p className="text-[10.5px] text-muted-foreground">
              Seluruh dataset publik BDA, KDA, dan Reguler Kabupaten Barru —
              langsung pakai tanpa API key
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Tutup katalog"
            className="text-muted-foreground hover:text-foreground"
          >
            <X />
          </Button>
        </header>

        <div className="space-y-2 border-b border-border/80 bg-background/30 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 stroke-[1.75] text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleLimit(PAGE_BATCH);
                }}
                placeholder="Cari judul, ID dataset, SKPD, atau kategori..."
                className="h-8 pr-7 pl-8 text-xs"
                autoFocus
              />
              {query && (
                <button
                  type="button"
                  aria-label="Hapus pencarian"
                  onClick={() => {
                    setQuery('');
                    setVisibleLimit(PAGE_BATCH);
                  }}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            {!loading && (
              <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground">
                {filtered.length} / {datasets.length} dataset
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="Filter jenis dataset"
              className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
            >
              {(
                [
                  ['all', `Semua (${typeCounts.all})`],
                  ['bda', `BDA (${typeCounts.bda})`],
                  ['kda', `KDA (${typeCounts.kda})`],
                  ['reguler', `Reguler (${typeCounts.reguler})`],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={typeFilter === value}
                  onClick={() => {
                    setTypeFilter(value);
                    setVisibleLimit(PAGE_BATCH);
                  }}
                  className={`h-6 rounded px-2 text-[10.5px] font-medium transition-colors ${
                    typeFilter === value
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter tahun dataset"
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setVisibleLimit(PAGE_BATCH);
              }}
              className={selectClass}
            >
              <option value="all">Semua Tahun</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  Tahun {yr}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter kategori dataset"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setVisibleLimit(PAGE_BATCH);
              }}
              className={selectClass}
            >
              <option value="all">Semua Kategori</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter SKPD produsen data"
              value={skpdFilter}
              onChange={(e) => {
                setSkpdFilter(e.target.value);
                setVisibleLimit(PAGE_BATCH);
              }}
              className={`${selectClass} max-w-[210px]`}
            >
              <option value="all">Semua SKPD ({availableSkpds.length})</option>
              {availableSkpds.map((skpd) => (
                <option key={skpd} value={skpd}>
                  {skpd}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-7 gap-1 px-2 text-[10.5px] text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="size-3" />
                Reset
              </Button>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
          {loading && (
            <div className="flex flex-col items-center justify-center gap-2.5 py-16 text-xs text-muted-foreground">
              <LoaderCircle className="size-5 animate-spin text-primary" />
              <span>Memuat seluruh katalog dataset Bolata...</span>
            </div>
          )}
          {!loading && filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Search className="size-5 stroke-[1.75] text-muted-foreground/60" />
              <p className="mt-2.5 text-xs font-medium text-foreground">
                Dataset tidak ditemukan
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Coba ubah filter jenis, tahun, SKPD, atau kata kunci pencarian.
              </p>
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetFilters}
                  className="mt-3 h-7 text-[11px]"
                >
                  Reset semua filter
                </Button>
              )}
            </div>
          )}
          {visibleDatasets.map((dataset) => {
            const meta = TYPE_META[dataset.datasetType];
            const isFetching = fetchingUid === dataset.uid;
            return (
              <button
                type="button"
                key={dataset.uid}
                disabled={fetchingUid !== null}
                onClick={() => void insertDataset(dataset)}
                className="group flex w-full items-center gap-3 rounded-lg border border-transparent px-3 py-2 text-left transition-[color,background-color,border-color] duration-150 hover:border-border hover:bg-accent/55 disabled:opacity-60"
              >
                <span className="grid w-11 shrink-0 place-items-center rounded-md border border-primary/25 bg-primary/10 py-1 font-mono text-[10.5px] font-semibold tabular-nums text-primary">
                  #{dataset.id}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.2 text-[9.5px] font-semibold tracking-wide ${meta.badgeClass}`}
                    >
                      {meta.short}
                    </span>
                    {dataset.year && (
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                        {dataset.year}
                      </span>
                    )}
                    <span className="min-w-0 truncate text-[11.5px] font-medium text-foreground">
                      {dataset.title}
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2 text-[10px] text-muted-foreground">
                    {dataset.skpd && (
                      <span className="inline-flex min-w-0 items-center gap-1 truncate">
                        <Building2 className="size-3 shrink-0 opacity-70" />
                        <span className="truncate">{dataset.skpd}</span>
                      </span>
                    )}
                    {dataset.category && (
                      <span className="shrink-0 rounded bg-muted/70 px-1.5 py-0.2 text-[9.5px] font-medium text-muted-foreground">
                        {dataset.category}
                      </span>
                    )}
                  </span>
                </span>
                {isFetching ? (
                  <LoaderCircle className="size-4 shrink-0 animate-spin text-primary" />
                ) : (
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                )}
              </button>
            );
          })}

          {!loading && filtered.length > visibleLimit && (
            <div className="flex items-center justify-center gap-2 pt-2 pb-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => setVisibleLimit((n) => n + PAGE_BATCH)}
              >
                Tampilkan {Math.min(PAGE_BATCH, filtered.length - visibleLimit)}{' '}
                berikutnya
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-[11px] text-muted-foreground"
                onClick={() => setVisibleLimit(filtered.length)}
              >
                Tampilkan semua ({filtered.length})
              </Button>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="border-t border-destructive/40 bg-destructive/10 px-4 py-2.5 text-[11px] text-destructive"
          >
            {error}
          </div>
        )}
      </section>
    </div>
  );
}
