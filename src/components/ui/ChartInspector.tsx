import {
  BarChart3,
  BarChartHorizontal,
  Database,
  PieChart,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  buildChartFromTable,
  createDefaultChartProps,
} from '@/lib/chartUtils';
import { useEditorStore } from '@/store/useEditorStore';
import type { ChartType, StatisticalTableBlock } from '@/types/book';
import type { ChartElement } from '@/types/document';

const CHART_TYPES: Array<{
  type: ChartType;
  label: string;
  icon: typeof BarChart3;
}> = [
  { type: 'bar', label: 'Batang', icon: BarChart3 },
  { type: 'horizontal-bar', label: 'Horiz.', icon: BarChartHorizontal },
  { type: 'donut', label: 'Donat', icon: PieChart },
  { type: 'pyramid', label: 'Piramida', icon: Users },
];

export function ChartInspector({ element }: { element: ChartElement }) {
  const pages = useEditorStore((s) => s.pages);
  const updateElement = useEditorStore((s) => s.updateElement);
  const showToast = useEditorStore((s) => s.showToast);

  const availableTables = useMemo(() => {
    const map = new Map<string, StatisticalTableBlock>();
    for (const page of pages) {
      for (const el of page.localElements) {
        if (
          el.type === 'table' &&
          !el.table.isPlaceholder &&
          !map.has(el.table.id)
        ) {
          map.set(el.table.id, el.table);
        }
      }
    }
    return Array.from(map.values());
  }, [pages]);

  const patchChart = (patch: Partial<ChartElement['chart']>) => {
    updateElement(element.id, {
      chart: { ...element.chart, ...patch },
    });
  };

  const handleTypeChange = (nextType: ChartType) => {
    if (nextType === 'pyramid' && element.chart.series.length < 2) {
      const preset = createDefaultChartProps('pyramid');
      updateElement(element.id, { chart: preset });
      return;
    }
    patchChart({ chartType: nextType });
  };

  const handleBindTable = (tableId: string) => {
    const table = availableTables.find((t) => t.id === tableId);
    if (!table) return;
    const nextChart = buildChartFromTable(table, element.chart.chartType);
    updateElement(element.id, {
      name: `Grafik · ${table.tableNumber || table.titleId.slice(0, 24)}`,
      chart: nextChart,
    });
    showToast(`Data grafik diisi dari Tabel ${table.tableNumber || table.titleId}.`, 'success');
  };

  const primarySeries = element.chart.series[0];
  const secondarySeries = element.chart.series[1];

  const updateRow = (
    rowIndex: number,
    patch: { label?: string; v0?: number; v1?: number },
  ) => {
    const categories = element.chart.categories.map((cat, idx) =>
      idx === rowIndex && patch.label !== undefined
        ? { id: patch.label, en: patch.label }
        : cat,
    );
    const series = element.chart.series.map((s, sIdx) => {
      if (sIdx === 0 && patch.v0 !== undefined) {
        const nextValues = [...s.values];
        nextValues[rowIndex] = patch.v0;
        return { ...s, values: nextValues };
      }
      if (sIdx === 1 && patch.v1 !== undefined) {
        const nextValues = [...s.values];
        nextValues[rowIndex] = patch.v1;
        return { ...s, values: nextValues };
      }
      return s;
    });
    patchChart({ categories, series });
  };

  const addDataRow = () => {
    const nextIdx = element.chart.categories.length + 1;
    patchChart({
      categories: [
        ...element.chart.categories,
        { id: `Kategori ${nextIdx}`, en: `Category ${nextIdx}` },
      ],
      series: element.chart.series.map((s) => ({
        ...s,
        values: [...s.values, 0],
      })),
    });
  };

  const removeDataRow = (rowIndex: number) => {
    if (element.chart.categories.length <= 1) return;
    patchChart({
      categories: element.chart.categories.filter((_, idx) => idx !== rowIndex),
      series: element.chart.series.map((s) => ({
        ...s,
        values: s.values.filter((_, idx) => idx !== rowIndex),
      })),
    });
  };

  return (
    <div className="space-y-3 border-b border-border/80 py-3">
      <div>
        <span className="mb-1.5 block text-[10.5px] font-medium text-muted-foreground">
          Jenis Grafik
        </span>
        <div className="grid grid-cols-4 gap-1 rounded-lg border border-border/80 bg-background/60 p-0.5">
          {CHART_TYPES.map(({ type, label, icon: Icon }) => {
            const active = element.chart.chartType === type;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={active}
                onClick={() => handleTypeChange(type)}
                className={`flex flex-col items-center gap-0.5 rounded-[5px] py-1.5 text-[9.5px] font-medium transition-colors ${
                  active
                    ? 'bg-primary/18 text-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
                }`}
              >
                <Icon className={`size-3.5 stroke-[1.75] ${active ? 'text-primary' : ''}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="mb-1 flex items-center gap-1 text-[10.5px] font-medium text-muted-foreground">
          <Database className="size-3 stroke-[1.75]" />
          <span>Ikat Data dari Tabel di Buku</span>
        </span>
        {availableTables.length > 0 ? (
          <Select
            value={
              availableTables.some((t) => t.id === element.chart.boundTableId)
                ? (element.chart.boundTableId ?? '')
                : ''
            }
            onValueChange={handleBindTable}
          >
            <SelectTrigger className="h-7 text-[11px]">
              <SelectValue placeholder="Pilih tabel statistik..." />
            </SelectTrigger>
            <SelectContent>
              {availableTables.map((table) => (
                <SelectItem key={table.id} value={table.id}>
                  <span className="truncate">
                    {table.tableNumber ? `${table.tableNumber} · ` : ''}
                    {table.titleId}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p className="rounded-md border border-dashed border-border/80 px-2.5 py-2 text-[10px] leading-relaxed text-muted-foreground">
            Belum ada tabel berisi data. Impor CSV/Excel atau muat dari API Bolata
            untuk mengikat grafik otomatis.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="block space-y-1 text-[10.5px] font-medium text-muted-foreground">
          <span>Judul Grafik (ID)</span>
          <Input
            value={element.chart.titleId}
            onChange={(e) => patchChart({ titleId: e.target.value })}
            className="h-7 text-[11px]"
          />
        </label>
        <label className="block space-y-1 text-[10.5px] font-medium text-muted-foreground">
          <span>Chart Title (EN)</span>
          <Input
            value={element.chart.titleEn}
            onChange={(e) => patchChart({ titleEn: e.target.value })}
            className="h-7 text-[11px] italic"
          />
        </label>
        <label className="block space-y-1 text-[10.5px] font-medium text-muted-foreground">
          <span>Sumber Data</span>
          <Input
            value={element.chart.sourceId ?? ''}
            onChange={(e) => patchChart({ sourceId: e.target.value })}
            className="h-7 text-[11px]"
          />
        </label>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10.5px] font-medium text-muted-foreground">
            Data Kategori ({element.chart.categories.length})
          </span>
          <Button
            variant="ghost"
            size="xs"
            onClick={addDataRow}
            className="h-5 px-1.5 text-[10px] text-primary hover:text-primary"
          >
            <Plus className="size-3" /> Baris
          </Button>
        </div>

        <div className="max-h-44 space-y-1 overflow-y-auto pr-0.5">
          {element.chart.categories.map((cat, idx) => (
            <div key={idx} className="flex items-center gap-1">
              <Input
                value={cat.id}
                onChange={(e) => updateRow(idx, { label: e.target.value })}
                aria-label={`Label kategori ${idx + 1}`}
                className="h-6 min-w-0 flex-1 px-1.5 text-[10.5px]"
              />
              {primarySeries && (
                <Input
                  type="number"
                  value={primarySeries.values[idx] ?? 0}
                  onChange={(e) =>
                    updateRow(idx, { v0: Number(e.target.value) || 0 })
                  }
                  aria-label={`Nilai 1 kategori ${idx + 1}`}
                  className="h-6 w-16 px-1.5 text-right font-mono text-[10.5px] tabular-nums"
                />
              )}
              {secondarySeries && (
                <Input
                  type="number"
                  value={secondarySeries.values[idx] ?? 0}
                  onChange={(e) =>
                    updateRow(idx, { v1: Number(e.target.value) || 0 })
                  }
                  aria-label={`Nilai 2 kategori ${idx + 1}`}
                  className="h-6 w-16 px-1.5 text-right font-mono text-[10.5px] tabular-nums"
                />
              )}
              <Button
                variant="ghost"
                size="icon-xs"
                disabled={element.chart.categories.length <= 1}
                onClick={() => removeDataRow(idx)}
                aria-label={`Hapus baris ${idx + 1}`}
                className="size-6 shrink-0 text-muted-foreground hover:text-destructive [&_svg]:size-3"
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
