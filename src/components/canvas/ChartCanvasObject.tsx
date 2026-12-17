import type { ComponentProps } from 'react';
import { Arc, Group, Line, Rect, Text } from 'react-konva';
import { CHART_PALETTE } from '@/lib/chartUtils';
import { formatIndonesianNumber } from '@/lib/tableUtils';
import { DOCUMENT_FONT_FAMILY, type ChartElement } from '@/types/document';

interface ChartCanvasObjectProps {
  element: ChartElement;
  commonProps: Omit<ComponentProps<typeof Group>, 'children'>;
}

const formatCompact = (value: number) => {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} jt`;
  if (Math.abs(value) >= 10_000) return `${(value / 1_000).toFixed(1)} rb`;
  return formatIndonesianNumber(value);
};

export function ChartCanvasObject({
  element,
  commonProps,
}: ChartCanvasObjectProps) {
  const { chart, width, height } = element;
  const padX = 14;
  const padTop = 12;
  const titleHeight = chart.titleEn ? 28 : 16;
  const footerHeight = chart.sourceId ? 18 : 8;
  const legendHeight = chart.series.length > 1 || chart.chartType === 'donut' ? 16 : 4;

  const plotX = padX;
  const plotY = padTop + titleHeight + 6;
  const plotW = Math.max(60, width - padX * 2);
  const plotH = Math.max(
    48,
    height - plotY - footerHeight - legendHeight - 6,
  );

  const categories = chart.categories;
  const series = chart.series;
  const allValues = series.flatMap((s) =>
    s.values.map((v) => (typeof v === 'number' && Number.isFinite(v) ? Math.abs(v) : 0)),
  );
  const maxVal = Math.max(1, ...allValues);

  return (
    <Group {...commonProps}>
      <Rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill="#ffffff"
        stroke="#e2e8f0"
        strokeWidth={1}
        cornerRadius={4}
      />

      {/* Bilingual Title */}
      <Text
        x={padX}
        y={padTop}
        width={plotW}
        text={chart.titleId || 'Grafik Statistik'}
        fontSize={10.5}
        fontStyle="bold"
        fontFamily={DOCUMENT_FONT_FAMILY}
        fill="#111827"
        ellipsis
        wrap="none"
      />
      {chart.titleEn && (
        <Text
          x={padX}
          y={padTop + 13}
          width={plotW}
          text={chart.titleEn}
          fontSize={8.5}
          fontStyle="italic"
          fontFamily={DOCUMENT_FONT_FAMILY}
          fill="#4b5563"
          ellipsis
          wrap="none"
        />
      )}

      {/* BAR CHART */}
      {chart.chartType === 'bar' && (() => {
        const labelBandH = 22;
        const chartH = Math.max(24, plotH - labelBandH);
        const slotW = plotW / Math.max(1, categories.length);
        const seriesCount = Math.max(1, series.length);
        const groupPad = Math.min(12, slotW * 0.22);
        const barW = Math.max(
          4,
          (slotW - groupPad * 2 - (seriesCount - 1) * 2) / seriesCount,
        );

        return (
          <Group x={plotX} y={plotY}>
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = chartH * (1 - ratio);
              return (
                <Line
                  key={ratio}
                  points={[0, y, plotW, y]}
                  stroke={ratio === 0 ? '#94a3b8' : '#e2e8f0'}
                  strokeWidth={ratio === 0 ? 1 : 0.75}
                />
              );
            })}
            {categories.map((cat, catIdx) => {
              const baseX = catIdx * slotW + groupPad;
              return (
                <Group key={`${cat.id}-${catIdx}`}>
                  {series.map((s, sIdx) => {
                    const val = Number(s.values[catIdx] ?? 0);
                    const barH = Math.max(1, (Math.max(0, val) / maxVal) * (chartH - 12));
                    const x = baseX + sIdx * (barW + 2);
                    const y = chartH - barH;
                    const color = s.color || CHART_PALETTE[sIdx % CHART_PALETTE.length];
                    return (
                      <Group key={s.id}>
                        <Rect
                          x={x}
                          y={y}
                          width={barW}
                          height={barH}
                          fill={color}
                          cornerRadius={[2, 2, 0, 0]}
                        />
                        {slotW >= 34 && (
                          <Text
                            x={x - 6}
                            y={Math.max(0, y - 10)}
                            width={barW + 12}
                            text={formatCompact(val)}
                            fontSize={7}
                            fontFamily={DOCUMENT_FONT_FAMILY}
                            fill="#374151"
                            align="center"
                            wrap="none"
                          />
                        )}
                      </Group>
                    );
                  })}
                  <Text
                    x={catIdx * slotW + 2}
                    y={chartH + 4}
                    width={slotW - 4}
                    text={cat.id}
                    fontSize={7.5}
                    fontFamily={DOCUMENT_FONT_FAMILY}
                    fill="#374151"
                    align="center"
                    ellipsis
                    wrap="none"
                  />
                </Group>
              );
            })}
          </Group>
        );
      })()}

      {/* HORIZONTAL BAR CHART */}
      {chart.chartType === 'horizontal-bar' && (() => {
        const labelW = Math.min(92, plotW * 0.3);
        const barAreaW = Math.max(40, plotW - labelW - 38);
        const rowH = plotH / Math.max(1, categories.length);
        const primary = series[0];
        const color = primary?.color || CHART_PALETTE[0];

        return (
          <Group x={plotX} y={plotY}>
            <Line
              points={[labelW, 0, labelW, plotH]}
              stroke="#94a3b8"
              strokeWidth={1}
            />
            {categories.map((cat, idx) => {
              const val = Number(primary?.values[idx] ?? 0);
              const w = Math.max(2, (Math.max(0, val) / maxVal) * barAreaW);
              const barH = Math.max(6, Math.min(16, rowH * 0.58));
              const y = idx * rowH + (rowH - barH) / 2;
              return (
                <Group key={`${cat.id}-${idx}`}>
                  <Text
                    x={0}
                    y={y + barH / 2 - 4}
                    width={labelW - 6}
                    text={cat.id}
                    fontSize={7.5}
                    fontFamily={DOCUMENT_FONT_FAMILY}
                    fill="#374151"
                    align="right"
                    ellipsis
                    wrap="none"
                  />
                  <Rect
                    x={labelW + 1}
                    y={y}
                    width={w}
                    height={barH}
                    fill={color}
                    cornerRadius={[0, 2, 2, 0]}
                  />
                  <Text
                    x={labelW + w + 5}
                    y={y + barH / 2 - 4}
                    text={formatCompact(val)}
                    fontSize={7.5}
                    fontFamily={DOCUMENT_FONT_FAMILY}
                    fill="#374151"
                  />
                </Group>
              );
            })}
          </Group>
        );
      })()}

      {/* DONUT CHART */}
      {chart.chartType === 'donut' && (() => {
        const primary = series[0];
        const values = categories.map((_, idx) => Math.max(0, Number(primary?.values[idx] ?? 0)));
        const total = Math.max(1, values.reduce((sum, v) => sum + v, 0));
        const radius = Math.min(plotH * 0.44, plotW * 0.25);
        const cx = plotX + radius + 16;
        const cy = plotY + plotH / 2;
        const legendX = cx + radius + 22;
        const legendW = Math.max(60, width - legendX - padX);

        let startAngle = -90;
        const slices = values.map((val, idx) => {
          const angle = (val / total) * 360;
          const slice = {
            cat: categories[idx],
            val,
            pct: Math.round((val / total) * 1000) / 10,
            startAngle,
            angle,
            color: CHART_PALETTE[idx % CHART_PALETTE.length],
          };
          startAngle += angle;
          return slice;
        });

        return (
          <Group>
            {slices.map((slice, idx) => (
              <Arc
                key={`${slice.cat.id}-${idx}`}
                x={cx}
                y={cy}
                innerRadius={radius * 0.56}
                outerRadius={radius}
                angle={Math.max(0.5, slice.angle)}
                rotation={slice.startAngle}
                fill={slice.color}
                stroke="#ffffff"
                strokeWidth={1}
              />
            ))}
            <Text
              x={cx - radius * 0.5}
              y={cy - 10}
              width={radius}
              text={formatCompact(total)}
              fontSize={9.5}
              fontStyle="bold"
              fontFamily={DOCUMENT_FONT_FAMILY}
              fill="#111827"
              align="center"
            />
            <Text
              x={cx - radius * 0.5}
              y={cy + 2}
              width={radius}
              text="Total"
              fontSize={7.5}
              fontFamily={DOCUMENT_FONT_FAMILY}
              fill="#6b7280"
              align="center"
            />

            {slices.slice(0, 7).map((slice, idx) => {
              const rowY = plotY + 6 + idx * 15;
              return (
                <Group key={`leg-${slice.cat.id}-${idx}`}>
                  <Rect
                    x={legendX}
                    y={rowY + 2}
                    width={7}
                    height={7}
                    cornerRadius={1.5}
                    fill={slice.color}
                  />
                  <Text
                    x={legendX + 11}
                    y={rowY + 1}
                    width={legendW - 44}
                    text={slice.cat.id}
                    fontSize={7.5}
                    fontFamily={DOCUMENT_FONT_FAMILY}
                    fill="#374151"
                    ellipsis
                    wrap="none"
                  />
                  <Text
                    x={legendX + legendW - 32}
                    y={rowY + 1}
                    width={32}
                    text={`${slice.pct}%`}
                    fontSize={7.5}
                    fontStyle="bold"
                    fontFamily={DOCUMENT_FONT_FAMILY}
                    fill="#111827"
                    align="right"
                  />
                </Group>
              );
            })}
          </Group>
        );
      })()}

      {/* POPULATION PYRAMID */}
      {chart.chartType === 'pyramid' && (() => {
        const leftSeries = series[0];
        const rightSeries = series[1] ?? series[0];
        const centerLabelW = 46;
        const halfW = Math.max(24, (plotW - centerLabelW) / 2 - 4);
        const centerX = plotX + plotW / 2;
        const rowH = plotH / Math.max(1, categories.length);
        const leftColor = leftSeries?.color || '#2563eb';
        const rightColor = rightSeries?.color || '#ea580c';

        return (
          <Group>
            {categories.map((cat, idx) => {
              const reversedIdx = categories.length - 1 - idx;
              const leftVal = Math.max(0, Number(leftSeries?.values[reversedIdx] ?? 0));
              const rightVal = Math.max(0, Number(rightSeries?.values[reversedIdx] ?? 0));
              const lw = (leftVal / maxVal) * halfW;
              const rw = (rightVal / maxVal) * halfW;
              const barH = Math.max(6, Math.min(16, rowH * 0.62));
              const y = plotY + idx * rowH + (rowH - barH) / 2;
              return (
                <Group key={`${cat.id}-${reversedIdx}`}>
                  <Rect
                    x={centerX - centerLabelW / 2 - lw}
                    y={y}
                    width={Math.max(2, lw)}
                    height={barH}
                    fill={leftColor}
                    cornerRadius={[2, 0, 0, 2]}
                  />
                  <Text
                    x={centerX - centerLabelW / 2}
                    y={y + barH / 2 - 4}
                    width={centerLabelW}
                    text={categories[reversedIdx]?.id ?? ''}
                    fontSize={7.5}
                    fontStyle="bold"
                    fontFamily={DOCUMENT_FONT_FAMILY}
                    fill="#374151"
                    align="center"
                  />
                  <Rect
                    x={centerX + centerLabelW / 2}
                    y={y}
                    width={Math.max(2, rw)}
                    height={barH}
                    fill={rightColor}
                    cornerRadius={[0, 2, 2, 0]}
                  />
                </Group>
              );
            })}
          </Group>
        );
      })()}

      {/* Series Legend (for Bar / Pyramid with multiple series) */}
      {chart.chartType !== 'donut' && series.length > 1 && (
        <Group x={padX} y={height - footerHeight - legendHeight}>
          {series.map((s, idx) => {
            const x = idx * 92;
            const color = s.color || CHART_PALETTE[idx % CHART_PALETTE.length];
            return (
              <Group key={s.id}>
                <Rect x={x} y={3} width={7} height={7} cornerRadius={1.5} fill={color} />
                <Text
                  x={x + 10}
                  y={2}
                  width={78}
                  text={s.labelId}
                  fontSize={7.5}
                  fontFamily={DOCUMENT_FONT_FAMILY}
                  fill="#374151"
                  ellipsis
                  wrap="none"
                />
              </Group>
            );
          })}
        </Group>
      )}

      {/* Source Footer */}
      {chart.sourceId && (
        <Text
          x={padX}
          y={height - footerHeight + 3}
          width={plotW}
          text={`Sumber / Source: ${chart.sourceId}`}
          fontSize={7}
          fontStyle="italic"
          fontFamily={DOCUMENT_FONT_FAMILY}
          fill="#6b7280"
          ellipsis
          wrap="none"
        />
      )}
    </Group>
  );
}
