import type { ComponentProps } from 'react';
import { Group, Rect, Text } from 'react-konva';
import { buildTableGroupSpans } from '../../lib/tableGroupSpans';
import { resolveTablePresentation } from '../../lib/tablePresets';
import { formatIndonesianNumber } from '../../lib/tableUtils';
import type { TableElement } from '../../types/document';

interface TableCanvasObjectProps {
  element: TableElement;
  commonProps: ComponentProps<typeof Group>;
}

/** Perkiraan jumlah baris teks setelah word-wrap pada lebar tertentu. */
const countLines = (text: string | undefined, width: number, fontSize: number) => {
  const value = (text ?? '').trim();
  if (!value) return 0;
  const maxChars = Math.max(4, Math.floor(width / (fontSize * 0.57)));
  return value
    .split('\n')
    .reduce(
      (total, line) =>
        total + Math.max(1, Math.ceil(line.trim().length / maxChars)),
      0,
    );
};

/** Perkiraan lebar teks untuk garis bawah label "Tabel / Table". */
const approximateWidth = (text: string, fontSize: number) =>
  Math.max(4, text.trim().length * fontSize * 0.6);

const isEmptyCell = (value: string | number | null | undefined) => {
  const text = String(value ?? '').trim();
  return text === '' || text === '-';
};

const bilingual = (id: string | undefined, en: string | undefined) => {
  const first = (id ?? '').trim();
  const second = (en ?? '').trim();
  if (!first) return second;
  if (!second || second === first) return first;
  return `${first} / ${second}`;
};

export function TableCanvasObject({
  element,
  commonProps,
}: TableCanvasObjectProps) {
  const table = element.table;
  const presentation = resolveTablePresentation(table);
  const fragment = element.fragment;
  const font = table.layoutConfig.fontSizePt;
  const lineHeight = font * 1.2;
  const cellPad = Math.max(3, font * 0.6);

  const visibleColumns = table.columns.filter((column) => column.visible);
  const chunkColumns = fragment
    ? visibleColumns.slice(fragment.columnStart, fragment.columnEnd)
    : visibleColumns.slice(0, table.layoutConfig.maxColsPerPage);
  const stickyColumns =
    fragment && fragment.columnStart > 0
      ? visibleColumns.filter((column) => column.isStickyKey)
      : [];
  const columns = [
    ...stickyColumns,
    ...chunkColumns.filter(
      (column) => !stickyColumns.some((sticky) => sticky.id === column.id),
    ),
  ];
  const rows = fragment
    ? table.rows.slice(fragment.rowStart, fragment.rowEnd)
    : table.rows.slice(0, table.layoutConfig.maxRowsPerPage);

  // Lebar kolom mengisi penuh area tabel tanpa mengecilkan font. Setiap kolom
  // dijamin cukup lebar untuk kata terpanjang pada header agar "Kecamatan"
  // tidak terpecah menjadi "Kecamata / n".
  const columnPad = Math.max(4, font * 0.7);
  const longestWordWidth = (text: string | undefined) => {
    const words = (text ?? '').split(/\s+/).filter(Boolean);
    if (words.length === 0) return 0;
    return Math.max(...words.map((word) => approximateWidth(word, font)));
  };
  const weights = columns.map((column) => Math.max(24, column.widthPt));
  const minWidths = columns.map((column) =>
    Math.min(
      element.width / 2,
      Math.max(
        longestWordWidth(column.labelId),
        longestWordWidth(column.labelEn),
      ) +
        columnPad * 2 +
        1,
    ),
  );
  const minTotal = minWidths.reduce((sum, width) => sum + width, 0);
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  const widths =
    minTotal >= element.width
      ? minWidths.map((width) => (width / minTotal) * element.width)
      : minWidths.map(
          (width, index) =>
            width + ((element.width - minTotal) * weights[index]) / weightTotal,
        );
  const columnX = (index: number) =>
    widths.slice(0, index).reduce((sum, width) => sum + width, 0);

  const renderSubchapter =
    table.renderSubchapter !== false &&
    Boolean(table.subchapterTitleId || table.subchapterTitleEn);
  const subIndent =
    presentation.subchapterIndentPt ??
    presentation.tableNumberWidthPt + presentation.titleGapPt;
  const subFont = font + 2.5;
  const subLine = subFont * 1.18;
  const subchapterHeight = renderSubchapter
    ? countLines(table.subchapterTitleId, element.width - subIndent, subFont) *
        subLine +
      countLines(table.subchapterTitleEn, element.width - subIndent, subFont) *
        subLine +
      font
    : 0;

  const hasTitleEn =
    Boolean(table.titleEn?.trim()) &&
    table.titleEn.trim() !== table.titleId.trim();
  // Halaman lanjutan memakai judul "Lanjutan Tabel/Continued Table n" di atas
  // tabel, tanpa mengulang caption Tabel/Table beserta judul lengkap.
  const isContinuation = Boolean(fragment && fragment.index > 0);
  const continuationLabel = 'Lanjutan Tabel/';
  const continuationLabelEn = `Continued Table ${table.tableNumber || ''}`.trim();
  const captionLabelWidth = table.tableNumber
    ? (presentation.captionLabelWidthPt ?? 0)
    : 0;
  const numberWidth = table.tableNumber ? presentation.tableNumberWidthPt : 0;
  const titleX =
    captionLabelWidth +
    numberWidth +
    (table.tableNumber ? presentation.titleGapPt : 0);
  const titleWidth = Math.max(48, element.width - titleX);
  const captionFont = font + 1;
  const captionLine = captionFont * 1.35;
  const titleIdLines = Math.max(1, countLines(table.titleId, titleWidth, captionFont));
  const titleEnLines = hasTitleEn
    ? countLines(table.titleEn, titleWidth, captionFont)
    : 0;
  const captionHeight = isContinuation
    ? captionLine
    : Math.max(
        captionLine * 1.6,
        titleIdLines * captionLine + titleEnLines * captionLine,
      );
  const captionY = subchapterHeight;
  const gridY = captionY + captionHeight + font * 1.2;

  const showsEnglish = (column: (typeof columns)[number]) =>
    Boolean(column.labelEn?.trim()) &&
    column.labelEn.trim() !== column.labelId.trim();
  const columnLines = columns.map((column, index) => {
    const width = Math.max(10, widths[index] - columnPad * 2);
    return {
      id: Math.max(1, countLines(column.labelId, width, font)),
      en: showsEnglish(column) ? countLines(column.labelEn, width, font) : 0,
    };
  });
  const groupSpans = buildTableGroupSpans(columns);
  const hasGroupEn = groupSpans.some((span) => Boolean(span.titleEn));
  const groupHeight =
    groupSpans.length > 0
      ? (hasGroupEn ? font * 2.35 : font * 1.2) + font * 0.6
      : 0;
  const headerTextLines = Math.max(
    1,
    ...columnLines.map((line) => line.id + line.en),
  );
  const headerHeight =
    groupHeight + font * 0.8 + headerTextLines * lineHeight + font * 0.8;
  const numberBandHeight = Math.max(16, font * 2.1);
  const baseRowHeight = Math.max(19, font * 2.45);
  const rowHeights = rows.map((row) => {
    const lines = Math.max(
      1,
      ...columns.map((column, index) =>
        countLines(
          String(row.cells[column.id] ?? ''),
          Math.max(10, widths[index] - cellPad * 2),
          font,
        ),
      ),
    );
    return Math.max(baseRowHeight, lines * lineHeight + font * 0.9);
  });
  const rowOffsets = rowHeights.reduce<number[]>(
    (acc, height) => [...acc, (acc[acc.length - 1] ?? 0) + height],
    [0],
  );
  const gridHeight =
    headerHeight +
    numberBandHeight +
    rowHeights.reduce((sum, height) => sum + height, 0);

  const notes = bilingual(table.notesId, table.notesEn);
  const source = bilingual(table.sourceId, table.sourceEn);
  // Catatan dan sumber hanya dicetak pada fragmen terakhir tabel.
  const isLastFragment =
    !fragment || fragment.count <= 1 || fragment.index === fragment.count - 1;
  const footerNotes = isLastFragment ? notes : '';
  const footerSource = isLastFragment ? source : '';
  const footerLabelWidth = Math.min(120, element.width * 0.3);
  const footerContentWidth = Math.max(40, element.width - footerLabelWidth);
  const footerLine = font * 1.32;
  const notesLines = footerNotes
    ? countLines(footerNotes, footerContentWidth, font)
    : 0;
  const sourceLines = footerSource
    ? countLines(footerSource, footerContentWidth, font)
    : 0;
  const hasFooter = Boolean(footerNotes || footerSource);
  const footerY = gridY + gridHeight + font * 1.2;
  const footerHeight = hasFooter
    ? (notesLines + sourceLines) * footerLine + font * 0.6
    : 0;
  const contentHeight = footerY + footerHeight;
  const scale = Math.min(1, element.height / Math.max(1, contentHeight));

  return (
    <Group
      {...commonProps}
      clipX={0}
      clipY={0}
      clipWidth={element.width}
      clipHeight={element.height}
    >
      <Group scaleX={scale} scaleY={scale}>
        {renderSubchapter && (
          <Group>
            {table.subchapterNumber && (
              <Text
                text={table.subchapterNumber}
                x={0}
                y={0}
                width={subIndent - font}
                fontSize={subFont}
                fontFamily={presentation.fontFamily}
                fill={presentation.titleTextColor}
                fontStyle="bold"
                lineHeight={1.18}
              />
            )}
            <Text
              text={table.subchapterTitleId ?? ''}
              x={subIndent}
              y={0}
              width={element.width - subIndent}
              fontSize={subFont}
              fontFamily={presentation.fontFamily}
              fill={presentation.titleTextColor}
              fontStyle="bold"
              lineHeight={1.18}
              wrap="word"
            />
            <Text
              text={table.subchapterTitleEn ?? ''}
              x={subIndent}
              y={
                Math.max(
                  1,
                  countLines(
                    table.subchapterTitleId,
                    element.width - subIndent,
                    subFont,
                  ),
                ) * subLine
              }
              width={element.width - subIndent}
              fontSize={subFont - 0.5}
              fontFamily={presentation.fontFamily}
              fill={presentation.titleTextColor}
              fontStyle="italic bold"
              lineHeight={1.18}
              wrap="word"
            />
          </Group>
        )}

        {isContinuation ? (
          <Group y={captionY}>
            <Text
              text={continuationLabel}
              x={0}
              y={0}
              fontSize={captionFont}
              fontFamily={presentation.fontFamily}
              fill={presentation.titleTextColor}
            />
            <Text
              text={continuationLabelEn}
              x={continuationLabel.length * captionFont * 0.47}
              y={0}
              fontSize={captionFont}
              fontFamily={presentation.fontFamily}
              fill={presentation.titleTextColor}
              fontStyle="italic"
            />
          </Group>
        ) : (
          <Group y={captionY}>
          {table.tableNumber && (
            <>
              <Text
                text="Tabel"
                x={0}
                y={0}
                width={captionLabelWidth}
                fontSize={captionFont}
                fontFamily={presentation.fontFamily}
                fill={presentation.titleTextColor}
                fontStyle="bold"
              />
              <Rect
                x={0}
                y={captionFont * 1.06}
                width={Math.min(
                  captionLabelWidth,
                  approximateWidth('Tabel', captionFont),
                )}
                height={0.7}
                fill={presentation.titleTextColor}
                listening={false}
              />
              <Text
                text="Table"
                x={0}
                y={captionLine}
                width={captionLabelWidth}
                fontSize={captionFont}
                fontFamily={presentation.fontFamily}
                fill={presentation.titleTextColor}
                fontStyle="italic bold"
              />
              <Rect
                x={0}
                y={captionLine + captionFont * 1.06}
                width={Math.min(
                  captionLabelWidth,
                  approximateWidth('Table', captionFont),
                )}
                height={0.7}
                fill={presentation.titleTextColor}
                listening={false}
              />
              <Text
                text={table.tableNumber}
                x={captionLabelWidth}
                y={0}
                width={numberWidth}
                fontSize={captionFont}
                fontFamily={presentation.fontFamily}
                fill={presentation.titleTextColor}
                fontStyle="bold"
              />
            </>
          )}
          <Text
            text={table.titleId}
            x={titleX}
            y={0}
            width={titleWidth}
            fontSize={captionFont}
            fontFamily={presentation.fontFamily}
            fill={presentation.titleTextColor}
            fontStyle="bold"
            lineHeight={1.22}
            wrap="word"
          />
            {hasTitleEn && (
              <Text
                text={table.titleEn}
                x={titleX}
                y={titleIdLines * captionLine}
                width={titleWidth}
                fontSize={captionFont}
                fontFamily={presentation.fontFamily}
                fill={presentation.titleTextColor}
                fontStyle="italic bold"
                lineHeight={1.22}
                wrap="word"
              />
            )}
          </Group>
        )}

        <Group y={gridY}>
          <Rect
            x={0}
            y={0}
            width={element.width}
            height={headerHeight}
            fill={presentation.headerFill}
            listening={false}
          />
          {groupSpans.map((span) => {
            const spanWidth = Math.max(
              10,
              widths
                .slice(span.start, span.end)
                .reduce((sum, w) => sum + w, 0) -
                columnPad * 2,
            );
            return (
              <Group key={`group-${span.start}-${span.titleId}`}>
                <Text
                  text={span.titleId}
                  x={columnX(span.start) + columnPad}
                  y={font * 0.55}
                  width={spanWidth}
                  align="center"
                  fontSize={font}
                  fontFamily={presentation.fontFamily}
                  fill={presentation.headerTextColor}
                  fontStyle="bold"
                  listening={false}
                />
                {span.titleEn && (
                  <Text
                    text={span.titleEn}
                    x={columnX(span.start) + columnPad}
                    y={font * 1.65}
                    width={spanWidth}
                    align="center"
                    fontSize={Math.max(6.5, font * 0.92)}
                    fontFamily={presentation.fontFamily}
                    fill={presentation.headerTextColor}
                    fontStyle="italic"
                    opacity={0.92}
                    listening={false}
                  />
                )}
              </Group>
            );
          })}
          {columns.map((column, index) => {
            const lines = columnLines[index];
            const showEn = showsEnglish(column);
            return (
              <Group key={`header-${column.id}`}>
                <Text
                  text={column.labelId}
                  x={columnX(index) + columnPad}
                  y={groupHeight + font * 0.8}
                  width={Math.max(10, widths[index] - columnPad * 2)}
                  align="center"
                  fontSize={font}
                  fontFamily={presentation.fontFamily}
                  fill={presentation.headerTextColor}
                  fontStyle="bold"
                  lineHeight={1.2}
                  wrap="word"
                />
                {showEn && (
                  <Text
                    text={column.labelEn}
                    x={columnX(index) + columnPad}
                    y={groupHeight + font * 0.8 + lines.id * lineHeight}
                    width={Math.max(10, widths[index] - columnPad * 2)}
                    align="center"
                    fontSize={font}
                    fontFamily={presentation.fontFamily}
                    fill={presentation.headerTextColor}
                    fontStyle="italic bold"
                    lineHeight={1.2}
                    wrap="word"
                  />
                )}
              </Group>
            );
          })}
          <Rect
            x={0}
            y={headerHeight}
            width={element.width}
            height={numberBandHeight}
            fill={presentation.columnNumberFill ?? presentation.headerFill}
            listening={false}
          />
          {columns.map((column, index) => (
            <Text
              key={`number-${column.id}`}
              text={column.columnNumber ?? `(${index + 1})`}
              x={columnX(index)}
              y={headerHeight}
              width={widths[index]}
              height={numberBandHeight}
              align="center"
              verticalAlign="middle"
              fontSize={font}
              fontFamily={presentation.fontFamily}
              fill={
                presentation.columnNumberTextColor ??
                presentation.headerTextColor
              }
              fontStyle="bold"
            />
          ))}
          <Rect
            x={0}
            y={headerHeight + numberBandHeight}
            width={element.width}
            height={1}
            fill={
              presentation.columnNumberRuleColor ??
              presentation.headerTextColor
            }
            listening={false}
          />

          {rows.map((row, rowIndex) => {
            const y =
              headerHeight + numberBandHeight + rowOffsets[rowIndex];
            const rowHeight = rowHeights[rowIndex];
            const totalRow = Boolean(row.isTotalRow);
            if (totalRow) {
              let mergeEnd = 1;
              while (
                mergeEnd < columns.length &&
                isEmptyCell(row.cells[columns[mergeEnd].id])
              ) {
                mergeEnd += 1;
              }
              const spanWidth = widths
                .slice(0, mergeEnd)
                .reduce((sum, width) => sum + width, 0);
              return (
                <Group key={row.id}>
                  <Rect
                    x={0}
                    y={y}
                    width={element.width}
                    height={rowHeight}
                    fill={presentation.totalFill}
                    listening={false}
                  />
                  <Text
                    text={String(row.cells[columns[0]?.id ?? ''] ?? '')}
                    x={cellPad}
                    y={y}
                    width={Math.max(10, spanWidth - cellPad * 2)}
                    height={rowHeight}
                    align="left"
                    verticalAlign="middle"
                    fontSize={font}
                    fontFamily={presentation.fontFamily}
                    fill={presentation.titleTextColor}
                    fontStyle="bold"
                  />
                  {columns.slice(mergeEnd).map((column, offset) => {
                    const index = mergeEnd + offset;
                    const value = row.cells[column.id];
                    const displayValue = table.layoutConfig.formatIndonesianNumber
                      ? formatIndonesianNumber(value)
                      : String(value ?? '-');
                    return (
                      <Text
                        key={column.id}
                        text={displayValue}
                        x={columnX(index) + cellPad}
                        y={y}
                        width={Math.max(10, widths[index] - cellPad * 2)}
                        height={rowHeight}
                        align={column.align}
                        verticalAlign="middle"
                        fontSize={font}
                        fontFamily={presentation.fontFamily}
                        fill={presentation.titleTextColor}
                        fontStyle="bold"
                      />
                    );
                  })}
                </Group>
              );
            }
            return (
              <Group key={row.id}>
                {rowIndex % 2 === 0 && (
                  <Rect
                    x={0}
                    y={y}
                    width={element.width}
                    height={rowHeight}
                    fill={presentation.alternateRowFill}
                    listening={false}
                  />
                )}
                {columns.map((column, index) => {
                  const value = row.cells[column.id];
                  const displayValue = table.layoutConfig.formatIndonesianNumber
                    ? formatIndonesianNumber(value)
                    : String(value ?? '-');
                  return (
                    <Text
                      key={column.id}
                      text={displayValue}
                      x={columnX(index) + cellPad}
                      y={y}
                      width={Math.max(10, widths[index] - cellPad * 2)}
                      height={rowHeight}
                      align={column.align}
                      verticalAlign="middle"
                      fontSize={font}
                      fontFamily={presentation.fontFamily}
                      fill={presentation.titleTextColor}
                      wrap="word"
                    />
                  );
                })}
                <Rect
                  x={0}
                  y={y + rowHeight - 0.5}
                  width={element.width}
                  height={0.5}
                  fill={presentation.rowLineColor}
                  listening={false}
                />
              </Group>
            );
          })}
        </Group>

        {hasFooter && (
          <Group y={footerY}>
            {footerNotes && (
              <>
                <Text
                  text="Catatan/Note:"
                  x={0}
                  y={0}
                  width={footerLabelWidth - cellPad}
                  fontSize={font}
                  fontFamily={presentation.fontFamily}
                  fill={presentation.titleTextColor}
                  wrap="word"
                />
                <Text
                  text={footerNotes}
                  x={footerLabelWidth}
                  y={0}
                  width={footerContentWidth}
                  fontSize={font}
                  fontFamily={presentation.fontFamily}
                  fill={presentation.titleTextColor}
                  lineHeight={1.32}
                  wrap="word"
                />
              </>
            )}
            {footerSource && (
              <>
                <Text
                  text="Sumber/Source:"
                  x={0}
                  y={notesLines * footerLine + font * 0.6}
                  width={footerLabelWidth - cellPad}
                  fontSize={font}
                  fontFamily={presentation.fontFamily}
                  fill={presentation.titleTextColor}
                  wrap="word"
                />
                <Text
                  text={footerSource}
                  x={footerLabelWidth}
                  y={notesLines * footerLine + font * 0.6}
                  width={footerContentWidth}
                  fontSize={font}
                  fontFamily={presentation.fontFamily}
                  fill={presentation.titleTextColor}
                  lineHeight={1.32}
                  wrap="word"
                />
              </>
            )}
          </Group>
        )}
      </Group>

      {table.isPlaceholder && (
        <>
          <Rect
            x={0}
            y={0}
            width={element.width}
            height={element.height}
            stroke={presentation.columnNumberFill ?? presentation.headerFill}
            strokeWidth={1}
            dash={[6, 6]}
            listening={false}
          />
          <Text
            text="Pilih dataset dari toolbar Tabel API"
            x={cellPad}
            y={element.height - font * 1.8}
            width={element.width - cellPad * 2}
            fontSize={Math.max(9, font)}
            fontFamily={presentation.fontFamily}
            fill={presentation.mutedTextColor}
          />
        </>
      )}
    </Group>
  );
}
