import type { KonvaEventObject } from 'konva/lib/Node';
import { Group, Image as KonvaImage, Rect, Text } from 'react-konva';
import { useImage } from '../../hooks/useImage';
import { inputState } from '../../lib/inputState';
import { computeSnap, type SnapGuideLine } from '../../lib/snapGuides';
import { useEditorStore } from '../../store/useEditorStore';
import type { CanvasElement } from '../../types/document';
import { ChartCanvasObject } from './ChartCanvasObject';
import { TableCanvasObject } from './TableCanvasObject';
import { parseSubchapterText } from '../../lib/subchapter';

interface CanvasObjectProps {
  element: CanvasElement;
  readOnly?: boolean;
  onSnapGuides?: (guides: SnapGuideLine[]) => void;
}

export function CanvasObject({
  element,
  readOnly = false,
  onSnapGuides,
}: CanvasObjectProps) {
  const editingId = useEditorStore((s) => s.editingId);
  const select = useEditorStore((s) => s.select);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const updateElement = useEditorStore((s) => s.updateElement);
  const openTableEditor = useEditorStore((s) => s.openTableEditor);
  const openDatasetCatalog = useEditorStore((s) => s.openDatasetCatalog);
  const image = useImage(element.type === 'image' ? element.src : undefined);
  const isEditing = editingId === element.id;

  const handleSelect = () => select(element.id);

  // Two-tier Konva rule: mutate node directly & update guide refs during drag,
  // zero React/Zustand setState calls on drag move!
  const handleDragMove = (event: KonvaEventObject<DragEvent>) => {
    const state = useEditorStore.getState();
    if (!state.snapEnabled) {
      onSnapGuides?.([]);
      return;
    }
    const node = event.target;
    const snapped = computeSnap(
      {
        id: element.id,
        x: node.x(),
        y: node.y(),
        width: element.width,
        height: element.height,
      },
      state.page,
    );
    node.x(snapped.x);
    node.y(snapped.y);
    onSnapGuides?.(snapped.guides);
  };

  const handleDragEnd = (event: KonvaEventObject<DragEvent>) => {
    onSnapGuides?.([]);
    updateElement(element.id, {
      x: event.target.x(),
      y: event.target.y(),
    });
  };

  const handleTransformEnd = (event: KonvaEventObject<Event>) => {
    const node = event.target;
    const baseScaleX =
      element.type === 'text' ? (element.horizontalScale ?? 1) : 1;
    const deltaScaleX = baseScaleX > 0 ? node.scaleX() / baseScaleX : node.scaleX();
    const scaleY = node.scaleY();
    node.scaleX(baseScaleX);
    node.scaleY(1);
    updateElement(element.id, {
      x: node.x(),
      y: node.y(),
      rotation: node.rotation(),
      width: Math.max(8, element.width * deltaScaleX),
      height: Math.max(8, element.height * scaleY),
    });
  };

  const handleDblClick = () => {
    if (element.type === 'text') beginEdit(element.id);
    if (element.type === 'table') {
      if (element.table.isPlaceholder) openDatasetCatalog(element.id);
      else openTableEditor(element.id);
    }
  };

  const isLocked = readOnly || Boolean(element.locked);

  const commonProps = {
    id: element.id,
    name: element.name,
    x: element.x,
    y: element.y,
    rotation: element.rotation,
    opacity: element.opacity ?? 1,
    listening: !isLocked,
    draggable: !isLocked && !isEditing,
    onClick: isLocked ? undefined : handleSelect,
    onTap: isLocked ? undefined : handleSelect,
    onDblClick: isLocked ? undefined : handleDblClick,
    onDblTap: isLocked ? undefined : handleDblClick,
    onDragMove: isLocked ? undefined : handleDragMove,
    onDragEnd: isLocked ? undefined : handleDragEnd,
    onDragStart: isLocked
      ? undefined
      : (event: KonvaEventObject<DragEvent>) => {
          if (inputState.space) event.target.stopDrag();
        },
    onTransformEnd: isLocked ? undefined : handleTransformEnd,
    onMouseEnter: isLocked
      ? undefined
      : (event: KonvaEventObject<MouseEvent>) => {
          const container = event.target.getStage()?.container();
          if (container) container.style.cursor = isEditing ? 'text' : 'move';
        },
    onMouseLeave: isLocked
      ? undefined
      : (event: KonvaEventObject<MouseEvent>) => {
          const container = event.target.getStage()?.container();
          if (container) container.style.cursor = 'default';
        },
  };

  if (element.type === 'table') {
    return <TableCanvasObject element={element} commonProps={commonProps} />;
  }
  if (element.type === 'chart') {
    return <ChartCanvasObject element={element} commonProps={commonProps} />;
  }
  if (element.type === 'rect') {
    return (
      <Rect
        {...commonProps}
        width={element.width}
        height={element.height}
        fill={element.fill}
        stroke={element.stroke}
        strokeWidth={element.strokeWidth ?? 0}
        cornerRadius={element.cornerRadius ?? 0}
      />
    );
  }
  if (element.type === 'image') {
    return (
      <KonvaImage
        {...commonProps}
        image={image ?? undefined}
        width={element.width}
        height={element.height}
        fill="#e5e7eb"
      />
    );
  }

  if (element.type === 'text' && element.semanticRole === 'subchapter-title') {
    const subchapter = parseSubchapterText(element);
    // Selaras referensi BPS: nomor rata kiri, judul menjorok 44 pt,
    // baris Inggris tebal-miring tepat di bawah judul Indonesia.
    const numberWidth = 40;
    const titleX = 44;
    const lineHeight = element.fontSize * element.lineHeight;
    return (
      <Group {...commonProps} visible={!isEditing}>
        <Text
          text={subchapter.number}
          x={0}
          y={0}
          width={numberWidth}
          height={lineHeight}
          align="left"
          fontSize={element.fontSize}
          fontFamily={element.fontFamily}
          fill={element.fill}
          fontStyle="bold"
        />
        <Text
          text={subchapter.titleId}
          x={titleX}
          y={0}
          width={element.width - titleX}
          height={lineHeight}
          fontSize={element.fontSize}
          fontFamily={element.fontFamily}
          fill={element.fill}
          fontStyle="bold"
          wrap="word"
        />
        <Text
          text={subchapter.titleEn}
          x={titleX}
          y={lineHeight}
          width={element.width - titleX}
          height={lineHeight}
          fontSize={element.fontSize}
          fontFamily={element.fontFamily}
          fill={element.fill}
          fontStyle="italic bold"
          wrap="word"
        />
      </Group>
    );
  }

  return (
    <Text
      {...commonProps}
      visible={!isEditing}
      width={element.wrap === 'none' ? undefined : element.width}
      scaleX={element.horizontalScale ?? 1}
      text={element.text}
      fontSize={element.fontSize}
      fontFamily={element.fontFamily}
      fill={element.fill}
      align={element.align}
      lineHeight={element.lineHeight}
      fontStyle={element.fontStyle ?? 'normal'}
      wrap={element.wrap ?? 'word'}
    />
  );
}
