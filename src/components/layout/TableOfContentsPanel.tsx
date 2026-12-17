import {
  BookOpen,
  FileSpreadsheet,
  FileText,
  Hash,
  Heading,
  ListTree,
  Table2,
} from 'lucide-react';
import { Button } from '../ui/button';
import { useEditorStore } from '../../store/useEditorStore';
import { parseSubchapterText } from '../../lib/subchapter';

interface TocEntry {
  id: string;
  kind: string;
  tableNumber: string;
  titleId: string;
  titleEn: string;
  pageId: string;
  pageNumber: string;
}

function entryIcon(kind: string) {
  const base = 'mt-0.5 size-3.5 shrink-0 stroke-[1.75]';
  if (kind === 'chapter-title') return <BookOpen className={`${base} text-primary`} />;
  if (kind === 'subchapter-title') return <Hash className={`${base} text-sky-600 dark:text-sky-400`} />;
  if (kind === 'table') return <Table2 className={`${base} text-amber-600 dark:text-amber-400`} />;
  return <Heading className={`${base} text-muted-foreground`} />;
}

export function TableOfContentsPanel() {
  const pages = useEditorStore((state) => state.pages);
  const activePageId = useEditorStore((state) => state.activePageId);
  const selectPage = useEditorStore((state) => state.selectPage);
  const generateTocPage = useEditorStore((state) => state.generateTocPage);

  const entries: TocEntry[] = pages
    .flatMap((page) => {
      const pageNumber =
        page.displayPageNumber || String(page.pageIndex + 1);
      const headings: TocEntry[] = page.localElements
        .filter(
          (element) =>
            element.type === 'text' &&
            element.semanticRole &&
            element.semanticRole !== 'body',
        )
        .flatMap((element) => {
          if (element.type !== 'text') return [];
          const subchapter =
            element.semanticRole === 'subchapter-title'
              ? parseSubchapterText(element)
              : null;
          return [
            {
              id: element.id,
              kind: element.semanticRole ?? 'heading',
              tableNumber: '',
              titleId: subchapter
                ? `${subchapter.number} ${subchapter.titleId}`
                : element.text,
              titleEn: subchapter?.titleEn ?? '',
              pageId: page.id,
              pageNumber,
            },
          ];
        });
      const tables: TocEntry[] = page.localElements
        .filter(
          (element) =>
            element.type === 'table' && !element.table.isPlaceholder,
        )
        .flatMap((element) =>
          element.type === 'table'
            ? [
                {
                  id: element.table.id,
                  kind: 'table',
                  tableNumber: element.table.tableNumber,
                  titleId: element.table.titleId,
                  titleEn: element.table.titleEn,
                  pageId: page.id,
                  pageNumber,
                },
              ]
            : [],
        );
      return [...headings, ...tables];
    })
    .filter(
      (entry, index, items) =>
        items.findIndex((item) => item.id === entry.id) === index,
    );

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {entries.length === 0 ? (
          <div className="flex flex-col items-center px-3 py-10 text-center">
            <div className="grid size-9 place-items-center rounded-lg border border-border/80 bg-background/60">
              <ListTree className="size-4 stroke-[1.75] text-muted-foreground" />
            </div>
            <p className="mt-3 text-[11.5px] font-medium text-foreground/90">
              Daftar isi masih kosong
            </p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
              Tambahkan judul bab, subbab, atau tabel berisi data pada halaman.
            </p>
          </div>
        ) : (
          <>
            <p className="mb-1.5 px-1.5 font-mono text-[10px] tabular-nums text-muted-foreground">
              {entries.length} entri terindeks
            </p>
            <ol className="space-y-0.5">
              {entries.map((entry) => {
                const isCurrent = entry.pageId === activePageId;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => selectPage(entry.pageId)}
                      className={`flex w-full items-start gap-2 rounded-lg border px-2 py-2 text-left text-[11px] transition-[color,background-color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                        isCurrent
                          ? 'border-primary/35 bg-primary/12 text-foreground'
                          : 'border-transparent hover:bg-accent/60'
                      }`}
                    >
                      {entryIcon(entry.kind)}
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug font-medium">
                          {entry.tableNumber && (
                            <span className="mr-1.5 font-mono text-[10px] font-semibold text-primary">
                              {entry.tableNumber}
                            </span>
                          )}
                          {entry.titleId}
                        </span>
                        {entry.titleEn && (
                          <span className="mt-0.5 block truncate text-[9.5px] italic text-muted-foreground">
                            {entry.titleEn}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                        {entry.pageNumber}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>

      <div className="shrink-0 space-y-1.5 border-t border-border p-2">
        <Button
          variant="outline"
          size="xs"
          className="h-7 w-full justify-start gap-1.5 text-[10.5px]"
          onClick={() => generateTocPage('toc')}
        >
          <FileText className="size-3.5 text-primary" />
          <span>Cetak Halaman Daftar Isi</span>
        </Button>
        <Button
          variant="outline"
          size="xs"
          className="h-7 w-full justify-start gap-1.5 text-[10.5px]"
          onClick={() => generateTocPage('tables')}
        >
          <FileSpreadsheet className="size-3.5 text-amber-600 dark:text-amber-400" />
          <span>Cetak Halaman Daftar Tabel</span>
        </Button>
      </div>
    </div>
  );
}
