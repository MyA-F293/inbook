import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Image as ImageIcon,
  Layers,
  Lock,
  LockOpen,
  Square,
  Table2,
  Trash2,
  Type,
} from 'lucide-react';
import { Button } from '../ui/button';
import { useEditorStore } from '../../store/useEditorStore';
import type { CanvasElement } from '../../types/document';

const typeIcon = (element: CanvasElement, locked = false) => {
  const base = 'size-3.5 shrink-0 stroke-[1.75]';
  if (element.type === 'text') {
    return <Type className={`${base} ${locked ? 'text-muted-foreground' : 'text-sky-600 dark:text-sky-400/90'}`} />;
  }
  if (element.type === 'table') {
    return <Table2 className={`${base} ${locked ? 'text-muted-foreground' : 'text-amber-600 dark:text-amber-400/90'}`} />;
  }
  if (element.type === 'chart') {
    return <BarChart3 className={`${base} ${locked ? 'text-muted-foreground' : 'text-violet-600 dark:text-violet-400/90'}`} />;
  }
  if (element.type === 'image') {
    return <ImageIcon className={`${base} ${locked ? 'text-muted-foreground' : 'text-emerald-600 dark:text-emerald-400/90'}`} />;
  }
  return <Square className={`${base} ${locked ? 'text-muted-foreground' : 'text-slate-600 dark:text-slate-400'}`} />;
};

export function LayersPanel() {
  const page = useEditorStore((state) => state.page);
  const masterElements = useEditorStore((state) => state.masterElements);
  const selectedId = useEditorStore((state) => state.selectedId);
  const select = useEditorStore((state) => state.select);
  const moveLayer = useEditorStore((state) => state.moveLayer);
  const updateElement = useEditorStore((state) => state.updateElement);
  const removeElement = useEditorStore((state) => state.removeElement);
  const layers = [...page.elements].reverse();

  return (
    <div className="overflow-y-auto p-2">
      {masterElements.length > 0 && (
        <div className="mb-2.5 border-b border-border/70 pb-2">
          <p className="mb-1 flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            <Lock className="size-3 stroke-[1.75]" />
            <span>Master · terkunci</span>
          </p>
          <div className="space-y-0.5">
            {[...masterElements].reverse().map((element) => (
              <div
                key={element.id}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px] text-muted-foreground/85"
              >
                {typeIcon(element, true)}
                <span className="min-w-0 flex-1 truncate">{element.name}</span>
                <Lock className="size-3 shrink-0 opacity-60" />
              </div>
            ))}
          </div>
        </div>
      )}

      {layers.length === 0 && masterElements.length === 0 && (
        <div className="flex flex-col items-center px-3 py-10 text-center">
          <div className="grid size-9 place-items-center rounded-lg border border-border/80 bg-background/60">
            <Layers className="size-4 stroke-[1.75] text-muted-foreground" />
          </div>
          <p className="mt-3 text-[11.5px] font-medium text-foreground/90">
            Belum ada objek
          </p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
            Tambahkan teks, kotak, gambar, atau tabel melalui toolbar.
          </p>
        </div>
      )}

      <div className="space-y-0.5">
        {layers.map((element) => {
          const isSelected = selectedId === element.id;
          return (
            <div
              key={element.id}
              className={`group flex items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-[color,background-color,border-color] duration-150 ${
                isSelected
                  ? 'border-primary/35 bg-primary/12 text-foreground'
                  : 'border-transparent hover:bg-accent/60'
              }`}
            >
              <button
                type="button"
                onClick={() => !element.locked && select(element.id)}
                className="flex min-w-0 flex-1 cursor-default items-center gap-2 text-left text-[11px]"
              >
                {typeIcon(element, Boolean(element.locked))}
                <span
                  className={`truncate font-medium ${
                    element.locked ? 'text-muted-foreground' : ''
                  }`}
                >
                  {element.name}
                </span>
              </button>
              <div
                className={`flex shrink-0 items-center gap-0.5 transition-opacity ${
                  isSelected || element.locked
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                }`}
              >
                <Button
                  variant="ghost"
                  size="icon-xs"
                  title={element.locked ? 'Buka kunci lapisan' : 'Kunci lapisan'}
                  aria-label={
                    element.locked
                      ? `Buka kunci ${element.name}`
                      : `Kunci ${element.name}`
                  }
                  onClick={() => {
                    const nextLocked = !element.locked;
                    updateElement(element.id, { locked: nextLocked });
                    if (nextLocked && isSelected) select(null);
                  }}
                  className={`size-5 [&_svg]:size-3 ${
                    element.locked
                      ? 'text-primary hover:text-primary'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {element.locked ? <Lock /> : <LockOpen />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  title="Naikkan lapisan"
                  aria-label={`Naikkan ${element.name}`}
                  onClick={() => moveLayer(element.id, 'up')}
                  className="size-5 text-muted-foreground hover:text-foreground [&_svg]:size-3"
                >
                  <ArrowUp />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  title="Turunkan lapisan"
                  aria-label={`Turunkan ${element.name}`}
                  onClick={() => moveLayer(element.id, 'down')}
                  className="size-5 text-muted-foreground hover:text-foreground [&_svg]:size-3"
                >
                  <ArrowDown />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  title="Hapus objek"
                  aria-label={`Hapus ${element.name}`}
                  onClick={() => removeElement(element.id)}
                  className="size-5 text-muted-foreground hover:text-destructive [&_svg]:size-3"
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
