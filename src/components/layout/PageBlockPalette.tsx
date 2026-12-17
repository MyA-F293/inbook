import {
  BarChart3,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  Pilcrow,
  Table2,
  Type,
} from 'lucide-react';
import type { PageBlockKind } from '../../store/useEditorStore';

interface PageBlockPaletteProps {
  onAdd: (kind: PageBlockKind) => void;
}

const blocks: Array<{
  kind: PageBlockKind;
  label: string;
  description: string;
  icon: typeof Type;
  accent: string;
}> = [
  {
    kind: 'chapter-title',
    label: 'Judul Bab',
    description: 'Heading utama pembuka bab',
    icon: Heading1,
    accent: 'text-sky-600 dark:text-sky-400',
  },
  {
    kind: 'subchapter-title',
    label: 'Subbab',
    description: 'Judul subbab bilingual BPS',
    icon: Heading2,
    accent: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    kind: 'heading',
    label: 'Heading',
    description: 'Judul bagian atau topik',
    icon: Heading3,
    accent: 'text-cyan-600 dark:text-cyan-400',
  },
  {
    kind: 'subtitle',
    label: 'Subjudul',
    description: 'Teks pendukung di bawah judul',
    icon: Type,
    accent: 'text-slate-600 dark:text-slate-300',
  },
  {
    kind: 'text',
    label: 'Teks Narasi',
    description: 'Paragraf uraian atau catatan',
    icon: Pilcrow,
    accent: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    kind: 'table',
    label: 'Slot Tabel',
    description: 'Placeholder tabel statistik API',
    icon: Table2,
    accent: 'text-amber-600 dark:text-amber-400',
  },
  {
    kind: 'chart',
    label: 'Grafik Data',
    description: 'Batang, donat, atau piramida',
    icon: BarChart3,
    accent: 'text-violet-600 dark:text-violet-400',
  },
];

export function PageBlockPalette({ onAdd }: PageBlockPaletteProps) {
  return (
    <div className="p-2">
      <p className="mb-2 px-1 text-[10.5px] text-muted-foreground">
        Klik atau seret blok ke area halaman
      </p>
      <div className="space-y-1.5">
        {blocks.map((block) => {
          const Icon = block.icon;
          return (
            <button
              type="button"
              draggable
              key={block.kind}
              title={block.description}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'copy';
                event.dataTransfer.setData(
                  'application/x-inbook-block',
                  block.kind,
                );
              }}
              onClick={() => onAdd(block.kind)}
              className="group flex w-full min-w-0 cursor-grab items-center gap-2.5 rounded-lg border border-border/80 bg-background/50 p-2 text-left transition-[border-color,background-color] duration-150 hover:border-primary/40 hover:bg-accent/55 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-md border border-border/70 bg-panel">
                <Icon className={`size-3.5 stroke-[1.75] ${block.accent}`} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-medium text-foreground">
                  {block.label}
                </span>
                <span className="block truncate text-[9.5px] text-muted-foreground">
                  {block.description}
                </span>
              </span>
              <GripVertical className="size-3.5 shrink-0 text-muted-foreground/40 transition-colors group-hover:text-muted-foreground" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
