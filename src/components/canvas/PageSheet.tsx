import type { ReactNode } from 'react';
import { Group, Rect } from 'react-konva';
import { useThemeStore } from '../../store/useThemeStore';
import {
  B5_BPS_MARGINS,
  type DocumentPage,
} from '../../types/document';

interface PageSheetProps {
  page: DocumentPage;
  showMargins?: boolean;
  isActive?: boolean;
  children?: ReactNode;
}

/**
 * Kertas dokumen: latar putih, bayangan, dan garis margin opsional.
 * Group ini menerima pan/zoom dari parent (EditorStage).
 */
export function PageSheet({
  page,
  showMargins = true,
  isActive = true,
  children,
}: PageSheetProps) {
  const margins = page.margins ?? B5_BPS_MARGINS;
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const isLight = resolvedTheme === 'light';

  return (
    <Group>
      <Rect
        x={0}
        y={0}
        width={page.width}
        height={page.height}
        fill="#ffffff"
        shadowColor={isLight ? '#0f172a' : '#000000'}
        shadowOpacity={
          isLight ? (isActive ? 0.16 : 0.1) : isActive ? 0.4 : 0.25
        }
        shadowBlur={isLight ? (isActive ? 22 : 12) : isActive ? 28 : 16}
        shadowOffset={{ x: 0, y: isLight ? 6 : 10 }}
        listening={false}
      />
      {showMargins && (
        <Rect
          x={margins.left}
          y={margins.top}
          width={page.width - margins.left - margins.right}
          height={page.height - margins.top - margins.bottom}
          stroke="#cbd5e1"
          strokeWidth={0.85}
          dash={[4, 5]}
          listening={false}
        />
      )}
      {children}
    </Group>
  );
}
