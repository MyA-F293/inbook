import type { BookPage, MasterPage } from '@/types/book';
import { B5_BPS, type CanvasElement } from '@/types/document';

interface PageThumbnailPreviewProps {
  page: BookPage;
  master?: MasterPage;
}

const getMasterElements = (page: BookPage, master?: MasterPage): CanvasElement[] => {
  if (!master) return [];
  const isEven = (page.pageIndex + 1) % 2 === 0;
  return master.isFacingPages && isEven
    ? master.leftPageElements
    : master.rightPageElements;
};

const pctX = (val: number) => `${(val / B5_BPS.width) * 100}%`;
const pctY = (val: number) => `${(val / B5_BPS.height) * 100}%`;

/**
 * Pratinjau mini halaman B5 berbasis HTML/CSS ringan (tanpa instance Konva tambahan),
 * menampilkan gambar latar, header tabel oranye BPS, grafik, kotak, dan garis teks.
 */
export function PageThumbnailPreview({
  page,
  master,
}: PageThumbnailPreviewProps) {
  const masterElements = getMasterElements(page, master);
  const allElements = [...masterElements, ...page.localElements];
  const isEmpty =
    page.localElements.length === 0 ||
    (page.localElements.length === 1 &&
      page.localElements[0].type === 'image' &&
      page.label.toLowerCase().includes('halaman kosong'));

  return (
    <div className="relative aspect-[499/709] w-full overflow-hidden rounded-[5px] border border-border/80 bg-white shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
      {allElements.slice(0, 48).map((el) => {
        const style = {
          left: pctX(Math.max(0, el.x)),
          top: pctY(Math.max(0, el.y)),
          width: pctX(Math.min(B5_BPS.width, Math.max(6, el.width))),
          height: pctY(Math.min(B5_BPS.height, Math.max(4, el.height))),
          opacity: el.opacity ?? 1,
        };

        if (el.type === 'image') {
          return (
            <img
              key={el.id}
              src={el.src}
              alt=""
              loading="lazy"
              draggable={false}
              className="pointer-events-none absolute object-cover"
              style={style}
            />
          );
        }

        if (el.type === 'rect') {
          return (
            <div
              key={el.id}
              className="pointer-events-none absolute"
              style={{
                ...style,
                backgroundColor: el.fill,
                borderRadius: el.cornerRadius ? `${Math.min(4, el.cornerRadius * 0.25)}px` : undefined,
              }}
            />
          );
        }

        if (el.type === 'table') {
          const headerFill = el.table.presentation?.headerFill ?? '#ea7b2d';
          const altFill = el.table.presentation?.alternateRowFill ?? '#fff4eb';
          return (
            <div
              key={el.id}
              className="pointer-events-none absolute flex flex-col overflow-hidden rounded-[1px] border border-slate-200/90 bg-white"
              style={style}
            >
              <div className="h-[10%] w-full shrink-0 bg-slate-800/15" />
              <div
                className="mt-[2%] h-[16%] w-full shrink-0"
                style={{ backgroundColor: headerFill }}
              />
              <div className="flex flex-1 flex-col justify-evenly px-[3%] py-[2%]">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <div
                    key={idx}
                    className="h-[9%] w-full"
                    style={{
                      backgroundColor: idx % 2 === 1 ? altFill : '#f1f5f9',
                    }}
                  />
                ))}
              </div>
            </div>
          );
        }

        if (el.type === 'chart') {
          return (
            <div
              key={el.id}
              className="pointer-events-none absolute flex items-end justify-around gap-[6%] rounded-[2px] border border-slate-200/80 bg-slate-50/90 px-[8%] pt-[16%] pb-[10%]"
              style={style}
            >
              <span className="h-[45%] flex-1 rounded-t-[1px] bg-orange-400" />
              <span className="h-[78%] flex-1 rounded-t-[1px] bg-sky-500" />
              <span className="h-[62%] flex-1 rounded-t-[1px] bg-amber-500" />
              <span className="h-[90%] flex-1 rounded-t-[1px] bg-emerald-500" />
            </div>
          );
        }

        // Text element miniature bar representation
        const isHeading = el.fontSize >= 12 || (el.fontStyle ?? '').includes('bold');
        const lineCount = Math.min(4, Math.max(1, el.text.split('\n').length));
        return (
          <div
            key={el.id}
            className="pointer-events-none absolute flex flex-col justify-start gap-[1.5px] overflow-hidden"
            style={style}
          >
            {Array.from({ length: lineCount }, (_, idx) => (
              <span
                key={idx}
                className="block rounded-[1px]"
                style={{
                  height: isHeading ? '2.5px' : '1.5px',
                  width: idx === lineCount - 1 && lineCount > 1 ? '68%' : '94%',
                  backgroundColor: el.fill || '#1e293b',
                  opacity: isHeading ? 0.72 : 0.36,
                }}
              />
            ))}
          </div>
        );
      })}

      {isEmpty && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rounded bg-slate-100/90 px-1.5 py-0.5 text-[7.5px] font-medium tracking-tight text-slate-400">
            Kosong
          </span>
        </div>
      )}
    </div>
  );
}
