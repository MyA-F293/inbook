import { BookOpen, ChevronRight, FileText } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';
import { parseSubchapterText } from '../../lib/subchapter';
import type { BookPage } from '../../types/book';

interface OutlineSubchapterGroup {
  id: string;
  number: string;
  titleId: string;
  titleEn: string;
  pages: BookPage[];
}

interface OutlineChapterGroup {
  id: string;
  title: string;
  subtitle?: string;
  pages: BookPage[];
  subchapters: OutlineSubchapterGroup[];
  loosePages: BookPage[];
}

const formatChapterHeading = (chapterId: string, titleId?: string) => {
  if (chapterId === 'sec-front-matter') return 'Bagian Depan';
  if (chapterId === 'sec-key-stats') return 'Statistik Kunci';
  const numMatch = chapterId.match(/^chapter-(\d+)$/i);
  if (numMatch) {
    return titleId ? `Bab ${numMatch[1]} · ${titleId}` : `Bab ${numMatch[1]}`;
  }
  return titleId || 'Dokumen Publikasi';
};

export function BookOutlinePanel() {
  const pages = useEditorStore((state) => state.pages);
  const activePageId = useEditorStore((state) => state.activePageId);
  const selectPage = useEditorStore((state) => state.selectPage);

  const subchapterOf = (page: BookPage) => {
    const table = page.localElements.find(
      (element) => element.type === 'table',
    );
    const subchapter = page.localElements.find(
      (element) =>
        element.type === 'text' &&
        element.semanticRole === 'subchapter-title',
    );
    const parsed =
      subchapter?.type === 'text'
        ? parseSubchapterText(subchapter)
        : null;
    const number =
      page.subchapterNumber ??
      (table?.type === 'table'
        ? table.table.subchapterNumber
        : undefined) ??
      parsed?.number ??
      '';
    return {
      id:
        page.subchapterId ??
        (table?.type === 'table' ? table.table.subchapterId : undefined) ??
        (number ? `sub-${number}` : ''),
      number,
      titleId:
        page.subchapterTitleId ??
        (table?.type === 'table'
          ? table.table.subchapterTitleId
          : undefined) ??
        parsed?.titleId ??
        parsed?.titleEn ??
        '',
      titleEn:
        page.subchapterTitleEn ??
        (table?.type === 'table'
          ? table.table.subchapterTitleEn
          : undefined) ??
        '',
    };
  };

  // Kelompokkan halaman secara dinamis per bab / bagian yang benar-benar ada di dokumen
  const chapterMap = new Map<string, OutlineChapterGroup>();
  for (const page of pages) {
    const chapterKey = page.chapterId || 'sec-front-matter';
    let group = chapterMap.get(chapterKey);
    if (!group) {
      group = {
        id: chapterKey,
        title: formatChapterHeading(chapterKey, page.chapterTitleId),
        subtitle: page.chapterTitleEn,
        pages: [],
        subchapters: [],
        loosePages: [],
      };
      chapterMap.set(chapterKey, group);
    }
    group.pages.push(page);
  }

  const chapters: OutlineChapterGroup[] = Array.from(chapterMap.values()).map(
    (group) => {
      const subMap = new Map<string, OutlineSubchapterGroup>();
      const loosePages: BookPage[] = [];

      for (const page of group.pages) {
        const sub = subchapterOf(page);
        if (sub.number) {
          let subGroup = subMap.get(sub.id);
          if (!subGroup) {
            subGroup = {
              id: sub.id,
              number: sub.number,
              titleId: sub.titleId,
              titleEn: sub.titleEn,
              pages: [],
            };
            subMap.set(sub.id, subGroup);
          }
          subGroup.pages.push(page);
        } else {
          loosePages.push(page);
        }
      }

      return {
        ...group,
        subchapters: Array.from(subMap.values()),
        loosePages,
      };
    },
  );

  const renderPageItem = (page: BookPage) => {
    const isActive = page.id === activePageId;
    const displayNum = page.displayPageNumber || String(page.pageIndex + 1);
    return (
      <li key={page.id}>
        <button
          type="button"
          onClick={() => selectPage(page.id)}
          className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[10.5px] transition-colors ${
            isActive
              ? 'bg-primary/14 font-medium text-foreground'
              : 'text-foreground/80 hover:bg-accent/55 hover:text-foreground'
          }`}
        >
          <FileText
            className={`size-3 shrink-0 stroke-[1.75] ${
              isActive ? 'text-primary' : 'text-muted-foreground'
            }`}
          />
          <span className="min-w-0 flex-1 truncate">{page.label}</span>
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
            {displayNum}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className="space-y-1.5 overflow-y-auto p-2">
      {chapters.length === 0 ? (
        <p className="px-2 py-6 text-center text-[10.5px] text-muted-foreground">
          Belum ada halaman pada publikasi ini.
        </p>
      ) : (
        chapters.map((chapter) => (
          <details
            key={chapter.id}
            open
            className="group/chapter rounded-lg border border-border/80 bg-background/40"
          >
            <summary className="flex cursor-pointer list-none items-center gap-2 px-2.5 py-2 text-[11px] font-semibold text-foreground transition-colors hover:bg-accent/40 [&::-webkit-details-marker]:hidden">
              <ChevronRight className="size-3.5 shrink-0 stroke-[1.75] text-muted-foreground transition-transform duration-150 group-open/chapter:rotate-90" />
              <BookOpen className="size-3.5 shrink-0 stroke-[1.75] text-primary" />
              <span className="min-w-0 flex-1 truncate">{chapter.title}</span>
              <span className="shrink-0 font-mono text-[9.5px] font-normal tabular-nums text-muted-foreground">
                {chapter.pages.length}
              </span>
            </summary>
            <div className="border-t border-border/70 p-1.5">
              {chapter.loosePages.length > 0 && (
                <ol className="mb-1 space-y-0.5 last:mb-0">
                  {chapter.loosePages.map(renderPageItem)}
                </ol>
              )}

              {chapter.subchapters.map((subchapter) => (
                <details
                  key={subchapter.id}
                  open
                  className="group/sub mb-1 last:mb-0"
                >
                  <summary className="flex cursor-pointer list-none items-start gap-1.5 rounded-md px-2 py-1.5 text-[10.5px] transition-colors hover:bg-accent/55 [&::-webkit-details-marker]:hidden">
                    <ChevronRight className="mt-0.5 size-3 shrink-0 stroke-[1.75] text-muted-foreground transition-transform duration-150 group-open/sub:rotate-90" />
                    <span className="shrink-0 font-mono text-[10px] font-semibold tabular-nums text-primary">
                      {subchapter.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-foreground">
                        {subchapter.titleId}
                      </span>
                      {subchapter.titleEn && (
                        <span className="block truncate text-[9.5px] italic text-muted-foreground">
                          {subchapter.titleEn}
                        </span>
                      )}
                    </span>
                  </summary>
                  <ol className="ml-4 space-y-0.5 border-l border-border/70 pl-2 pt-0.5">
                    {subchapter.pages.map(renderPageItem)}
                  </ol>
                </details>
              ))}
            </div>
          </details>
        ))
      )}
    </div>
  );
}
