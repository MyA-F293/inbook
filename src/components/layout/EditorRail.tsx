import {
  Blocks,
  Files,
  FolderTree,
  Layers,
  LayoutTemplate,
  ListTree,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { LeftPanelTab } from './LeftPanel';

interface EditorRailProps {
  value: LeftPanelTab;
  panelOpen: boolean;
  onChange: (tab: LeftPanelTab) => void;
  onTogglePanel: () => void;
}

const items: Array<{
  id: LeftPanelTab;
  label: string;
  description: string;
  icon: typeof Files;
}> = [
  { id: 'pages', label: 'Halaman', description: 'Daftar halaman dokumen', icon: Files },
  { id: 'blocks', label: 'Blok', description: 'Palet blok halaman', icon: Blocks },
  { id: 'masters', label: 'Master', description: 'Halaman master & tata letak', icon: LayoutTemplate },
  { id: 'layers', label: 'Layer', description: 'Susunan objek halaman aktif', icon: Layers },
  { id: 'toc', label: 'TOC', description: 'Daftar isi otomatis', icon: ListTree },
  { id: 'outline', label: 'Outline', description: 'Struktur bab & subbab', icon: FolderTree },
];

/**
 * Rail ikon vertikal gaya editor desain: memilih atau menyembunyikan panel kiri.
 */
export function EditorRail({
  value,
  panelOpen,
  onChange,
  onTogglePanel,
}: EditorRailProps) {
  return (
    <nav
      aria-label="Panel editor"
      className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-border bg-panel py-2"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = panelOpen && value === item.id;
        return (
          <Tooltip key={item.id}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onChange(item.id)}
                aria-pressed={active}
                aria-label={item.label}
                className={`group relative flex h-11 w-11 flex-col items-center justify-center gap-1 rounded-lg text-[9px] font-medium transition-[color,background-color] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                  active
                    ? 'bg-primary/14 text-primary'
                    : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 bottom-2 -left-1.5 w-[2.5px] rounded-r-full bg-primary"
                  />
                )}
                <Icon
                  className={`size-[17px] stroke-[1.75] transition-transform duration-150 ${
                    active ? 'scale-105' : 'group-hover:scale-105'
                  }`}
                />
                <span className="leading-none tracking-tight">{item.label}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <span>{item.label}</span>
              <span className="text-muted-foreground">
                · {active ? 'Klik lagi untuk sembunyikan' : item.description}
              </span>
            </TooltipContent>
          </Tooltip>
        );
      })}

      <div className="mt-auto pt-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onTogglePanel}
              aria-label={panelOpen ? 'Sembunyikan panel kiri' : 'Tampilkan panel kiri'}
              aria-pressed={panelOpen}
              className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {panelOpen ? (
                <PanelLeftClose className="size-4 stroke-[1.75]" />
              ) : (
                <PanelLeftOpen className="size-4 stroke-[1.75]" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">
            <span>{panelOpen ? 'Sembunyikan panel kiri' : 'Tampilkan panel kiri'}</span>
            <kbd className="rounded border border-border/80 bg-muted/70 px-1 py-px font-mono text-[9.5px] text-muted-foreground">
              Ctrl+B
            </kbd>
          </TooltipContent>
        </Tooltip>
      </div>
    </nav>
  );
}
