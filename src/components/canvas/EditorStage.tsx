import type { KonvaEventObject } from 'konva/lib/Node';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { Group, Layer, Line, Rect, Stage, Transformer } from 'react-konva';
import type Konva from 'konva';
import { canvasRefs } from '../../lib/canvasRefs';
import { exportPagePDF, exportPagePNG } from '../../lib/exportActions';
import { createRectElement, createTextElement } from '../../lib/factory';
import { inputState } from '../../lib/inputState';
import {
  downloadProjectJson,
  serializeProjectFile,
} from '../../lib/projectPersistence';
import type { SnapGuideLine } from '../../lib/snapGuides';
import { resolveElementsTokens } from '../../lib/tokenResolver';
import { useEditorStore } from '../../store/useEditorStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { B5_BPS, B5_BPS_MARGINS } from '../../types/document';
import { CanvasObject } from './CanvasObject';
import { PageSheet } from './PageSheet';
import { TextEditorOverlay } from './TextEditorOverlay';
import type { PageBlockKind } from '../../store/useEditorStore';
import type { BookPage, MasterPage } from '../../types/book';

const isTypingTarget = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable
  );
};

const hasBlockingModal = () => {
  const s = useEditorStore.getState();
  return Boolean(
    s.tableEditorId ||
      s.datasetCatalogOpen ||
      s.datasetCatalogTableId ||
      s.settingsOpen ||
      s.importPublicationOpen,
  );
};

const getMasterElementsFor = (bookPage: BookPage, masters: MasterPage[]) => {
  const master = masters.find((m) => m.id === bookPage.masterId);
  if (!master) return [];
  const isEven = (bookPage.pageIndex + 1) % 2 === 0;
  return master.isFacingPages && isEven
    ? master.leftPageElements
    : master.rightPageElements;
};

export function EditorStage() {
  const page = useEditorStore((s) => s.page);
  const masterElements = useEditorStore((s) => s.masterElements);
  const pages = useEditorStore((s) => s.pages);
  const masterPages = useEditorStore((s) => s.masterPages);
  const projectSettings = useEditorStore((s) => s.projectSettings);
  const activePageId = useEditorStore((s) => s.activePageId);
  const editingMasterId = useEditorStore((s) => s.editingMasterId);
  const showMargins = useEditorStore((s) => s.showMargins);
  const spreadMode = useEditorStore((s) => s.spreadMode);
  const zoom = useEditorStore((s) => s.zoom);
  const pan = useEditorStore((s) => s.pan);
  const selectedId = useEditorStore((s) => s.selectedId);
  const editingId = useEditorStore((s) => s.editingId);

  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const pageRef = useRef<Konva.Group>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const vGuideRef = useRef<Konva.Line>(null);
  const hGuideRef = useRef<Konva.Line>(null);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const spaceRef = useRef(false);
  const panState = useRef<{
    pointer: { x: number; y: number };
    pan: { x: number; y: number };
  } | null>(null);

  /* ---------- Imperative snap guide updater (zero React re-renders) ---------- */
  const updateSnapGuides = useCallback(
    (guides: SnapGuideLine[]) => {
      const vLine = vGuideRef.current;
      const hLine = hGuideRef.current;
      const vGuide = guides.find((g) => g.orientation === 'V');
      const hGuide = guides.find((g) => g.orientation === 'H');

      if (vLine) {
        if (vGuide) {
          vLine.points([vGuide.position, 0, vGuide.position, page.height]);
          vLine.visible(true);
        } else {
          vLine.visible(false);
        }
      }
      if (hLine) {
        if (hGuide) {
          hLine.points([0, hGuide.position, page.width, hGuide.position]);
          hLine.visible(true);
        } else {
          hLine.visible(false);
        }
      }
      vLine?.getLayer()?.batchDraw();
    },
    [page.height, page.width],
  );

  /* ---------- Resize observer ---------- */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let rafId = 0;
    let lastWidth = 0;
    let lastHeight = 0;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      if (width === lastWidth && height === lastHeight) return;
      lastWidth = width;
      lastHeight = height;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setSize({ width, height });
        useEditorStore.getState().setViewport({ width, height });
      });
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  /* ---------- Ref kanvas untuk ekspor ---------- */
  useEffect(() => {
    canvasRefs.stage = stageRef.current;
    canvasRefs.page = pageRef.current;
  }, [page, size, spreadMode]);

  /* ---------- Transformer mengikuti seleksi ---------- */
  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;
    if (!selectedId || editingId) {
      transformer.nodes([]);
    } else {
      const node = stage.findOne(`#${selectedId}`);
      transformer.nodes(node ? [node] : []);
    }
    transformer.getLayer()?.batchDraw();
  }, [selectedId, editingId, page.elements]);

  /* ---------- Shortcut keyboard ---------- */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (hasBlockingModal()) return;
      if (e.code === 'Space' && !isTypingTarget(e.target)) {
        e.preventDefault();
        spaceRef.current = true;
        inputState.space = true;
        setSpacePressed(true);
        return;
      }
      if (isTypingTarget(e.target)) return;

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) useEditorStore.getState().redo();
        else useEditorStore.getState().undo();
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && key === 'y') {
        e.preventDefault();
        useEditorStore.getState().redo();
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && key === 's') {
        e.preventDefault();
        const s = useEditorStore.getState();
        const file = serializeProjectFile({
          projectSettings: s.projectSettings,
          pages: s.pages,
          masterPages: s.masterPages,
          activePageId: s.activePageId,
        });
        const filename = downloadProjectJson(file);
        s.showToast(`Proyek disimpan: ${filename}`, 'success');
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && key === 'i') {
        e.preventDefault();
        useEditorStore.getState().openImportPublication();
        return;
      }
      if (mod && e.shiftKey && !e.altKey && key === 'e') {
        e.preventDefault();
        void exportPagePNG();
        return;
      }
      if (mod && e.shiftKey && !e.altKey && key === 'p') {
        e.preventDefault();
        void exportPagePDF();
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && key === 'd') {
        const { selectedId: id, duplicateElement } = useEditorStore.getState();
        if (id) {
          e.preventDefault();
          duplicateElement(id);
        }
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && key === 'c') {
        const { selectedId: id, copyElement } = useEditorStore.getState();
        if (id) {
          e.preventDefault();
          copyElement(id);
        }
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && key === 'v') {
        const { clipboard, pasteElement } = useEditorStore.getState();
        if (clipboard) {
          e.preventDefault();
          pasteElement();
        }
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && e.key === '0') {
        e.preventDefault();
        useEditorStore.getState().fitView();
        return;
      }
      if (mod && !e.altKey && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        useEditorStore.getState().zoomBy(1.2);
        return;
      }
      if (mod && !e.altKey && e.key === '-') {
        e.preventDefault();
        useEditorStore.getState().zoomBy(1 / 1.2);
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && (e.key === '\\' || e.code === 'Backslash')) {
        e.preventDefault();
        useWorkspaceStore.getState().toggleFocusMode();
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && key === 'b') {
        e.preventDefault();
        useWorkspaceStore.getState().toggleLeftPanel();
        return;
      }
      if (e.altKey && !mod && (e.key === '2' || e.code === 'Digit2')) {
        e.preventDefault();
        useWorkspaceStore.getState().toggleInspector();
        return;
      }
      if (e.altKey && !mod && key === 't') {
        e.preventDefault();
        useWorkspaceStore.getState().toggleToolbar();
        return;
      }
      if (mod && (e.key === ']' || e.key === '[')) {
        e.preventDefault();
        const { selectedId: layerId, moveLayer } = useEditorStore.getState();
        if (layerId) moveLayer(layerId, e.key === ']' ? 'up' : 'down');
        return;
      }
      if (!mod && !e.altKey && (key === 't' || key === 'r')) {
        e.preventDefault();
        const state = useEditorStore.getState();
        state.addElement(
          key === 't'
            ? createTextElement(state.page)
            : createRectElement(state.page),
        );
        return;
      }
      if (
        !mod &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        const { selectedId: id, nudgeElement } = useEditorStore.getState();
        if (id) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const dx =
            e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy =
            e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          nudgeElement(id, dx, dy);
        }
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const { selectedId: id, removeElement } = useEditorStore.getState();
        if (id) {
          e.preventDefault();
          removeElement(id);
        }
        return;
      }
      if (e.key === 'Escape') {
        useEditorStore.getState().select(null);
        useEditorStore.getState().endEdit();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceRef.current = false;
        inputState.space = false;
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  /* ---------- Wheel: pindah halaman, Ctrl/Cmd + wheel: zoom ---------- */
  const wheelAccum = useRef({ total: 0, time: 0 });
  const handleWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const state = useEditorStore.getState();
    if (e.evt.ctrlKey || e.evt.metaKey) {
      const stage = stageRef.current;
      if (!stage) return;
      const pointer = stage.getPointerPosition();
      if (!pointer) return;

      const { zoom: currentZoom, pan: currentPan } = state;
      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const scaleBy = 1.08;
      const nextZoom = Math.min(
        8,
        Math.max(
          0.1,
          direction > 0 ? currentZoom * scaleBy : currentZoom / scaleBy,
        ),
      );
      const ratio = nextZoom / currentZoom;
      state.setPan({
        x: pointer.x - (pointer.x - currentPan.x) * ratio,
        y: pointer.y - (pointer.y - currentPan.y) * ratio,
      });
      state.setZoom(nextZoom);
      return;
    }

    if (state.editingId) return;

    const now = Date.now();
    if (now - wheelAccum.current.time > 400) wheelAccum.current.total = 0;
    wheelAccum.current.time = now;
    wheelAccum.current.total += e.evt.deltaY;
    if (Math.abs(wheelAccum.current.total) < 40) return;
    const forward = wheelAccum.current.total > 0;
    wheelAccum.current.total = 0;

    const allPages = state.pages;
    const index = allPages.findIndex((p) => p.id === state.activePageId);
    if (index < 0) return;
    const nextIndex = Math.min(
      allPages.length - 1,
      Math.max(0, index + (forward ? 1 : -1)),
    );
    if (nextIndex !== index) state.selectPage(allPages[nextIndex].id);
  };

  /* ---------- Pan (Space + drag / middle mouse) ---------- */
  const handleMouseDown = (e: KonvaEventObject<MouseEvent>) => {
    const isMiddle = e.evt.button === 1;
    if (isMiddle || spaceRef.current) {
      e.evt.preventDefault();
      const stage = stageRef.current;
      const pointer = stage?.getPointerPosition();
      if (!pointer) return;
      panState.current = { pointer, pan: { ...useEditorStore.getState().pan } };
      setIsPanning(true);
    }
  };

  const handleMouseMove = () => {
    const state = panState.current;
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!state || !pointer) return;
    useEditorStore.getState().setPan({
      x: state.pan.x + (pointer.x - state.pointer.x),
      y: state.pan.y + (pointer.y - state.pointer.y),
    });
  };

  const handleMouseUp = () => {
    panState.current = null;
    setIsPanning(false);
  };

  const handleStageClick = (e: KonvaEventObject<MouseEvent>) => {
    if (e.target === e.target.getStage()) {
      useEditorStore.getState().select(null);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const kind = event.dataTransfer.getData(
      'application/x-inbook-block',
    ) as PageBlockKind;
    if (!kind) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const state = useEditorStore.getState();
    const width =
      kind === 'table' || kind === 'chart'
        ? state.page.width - state.page.margins!.left - state.page.margins!.right
        : 375;
    const x = Math.max(
      state.page.margins?.left ?? 0,
      Math.min(
        state.page.width - width,
        (event.clientX - rect.left - state.pan.x) / state.zoom - width / 2,
      ),
    );
    const y = Math.max(
      state.page.margins?.top ?? 0,
      Math.min(
        state.page.height - 60,
        (event.clientY - rect.top - state.pan.y) / state.zoom - 20,
      ),
    );
    state.addPageBlock(kind, { x, y });
  };

  const cursor = isPanning ? 'grabbing' : spacePressed ? 'grab' : 'default';
  const activeBookPage = pages.find((bookPage) => bookPage.id === activePageId);
  const activeIndex = pages.findIndex((bookPage) => bookPage.id === activePageId);

  const resolvedMasterElements = editingMasterId
    ? []
    : resolveElementsTokens(masterElements, projectSettings, activeBookPage);

  const resolvedLocalElements = editingMasterId
    ? page.elements
    : resolveElementsTokens(page.elements, projectSettings, activeBookPage);

  // Facing companion page for Spread mode (even = left, odd = right)
  const isSpreadActive = spreadMode && !editingMasterId && activeIndex >= 0;
  const activeIsEven = activeIndex >= 0 && (activeIndex + 1) % 2 === 0;
  const companionIndex = isSpreadActive
    ? activeIsEven
      ? activeIndex + 1
      : activeIndex - 1
    : -1;
  const companionBookPage =
    companionIndex >= 0 && companionIndex < pages.length
      ? pages[companionIndex]
      : null;
  const companionOffsetX = activeIsEven ? page.width + 2 : -(page.width + 2);

  return (
    <div
      ref={containerRef}
      className="canvas-surface relative min-h-0 flex-1 overflow-hidden"
      style={{ cursor }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={handleDrop}
    >
      {size.width > 0 && size.height > 0 && (
        <div className="absolute inset-0">
          <Stage
            ref={stageRef}
            width={size.width}
            height={size.height}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onClick={handleStageClick}
        >
          <Layer>
            {/* Companion facing page in Spread Mode */}
            {companionBookPage && (
              <Group
                x={pan.x + companionOffsetX * zoom}
                y={pan.y}
                scaleX={zoom}
                scaleY={zoom}
                opacity={0.86}
                onClick={() => useEditorStore.getState().selectPage(companionBookPage.id)}
              >
                <PageSheet
                  page={{
                    id: companionBookPage.id,
                    width: B5_BPS.width,
                    height: B5_BPS.height,
                    margins: B5_BPS_MARGINS,
                    elements: companionBookPage.localElements,
                  }}
                  showMargins={showMargins}
                  isActive={false}
                >
                  {resolveElementsTokens(
                    getMasterElementsFor(companionBookPage, masterPages),
                    projectSettings,
                    companionBookPage,
                  ).map((el) => (
                    <CanvasObject key={`cmp-m-${el.id}`} element={el} readOnly />
                  ))}
                  {resolveElementsTokens(
                    companionBookPage.localElements,
                    projectSettings,
                    companionBookPage,
                  ).map((el) => (
                    <CanvasObject key={`cmp-l-${el.id}`} element={el} readOnly />
                  ))}
                  {/* Subtle click overlay so companion page is easy to switch to */}
                  <Rect
                    x={0}
                    y={0}
                    width={B5_BPS.width}
                    height={B5_BPS.height}
                    fill="transparent"
                  />
                </PageSheet>
              </Group>
            )}

            {/* Active Page */}
            <Group
              ref={pageRef}
              x={pan.x}
              y={pan.y}
              scaleX={zoom}
              scaleY={zoom}
            >
              <PageSheet page={page} showMargins={showMargins} isActive>
                {resolvedMasterElements.map((element) => (
                  <CanvasObject key={element.id} element={element} readOnly />
                ))}
                {resolvedLocalElements.map((element) => (
                  <CanvasObject
                    key={element.id}
                    element={element}
                    onSnapGuides={updateSnapGuides}
                  />
                ))}

                {/* Center spine crease shadow when in Spread Mode */}
                {companionBookPage && (
                  <Rect
                    x={activeIsEven ? page.width - 8 : 0}
                    y={0}
                    width={8}
                    height={page.height}
                    fill="rgba(15, 23, 42, 0.08)"
                    listening={false}
                  />
                )}

                {/* Imperative Smart Snap Guide Lines */}
                <Line
                  ref={vGuideRef}
                  points={[0, 0, 0, page.height]}
                  stroke="#3b82f6"
                  strokeWidth={1 / Math.max(0.5, zoom)}
                  dash={[4, 3]}
                  visible={false}
                  listening={false}
                />
                <Line
                  ref={hGuideRef}
                  points={[0, 0, page.width, 0]}
                  stroke="#3b82f6"
                  strokeWidth={1 / Math.max(0.5, zoom)}
                  dash={[4, 3]}
                  visible={false}
                  listening={false}
                />
              </PageSheet>
            </Group>

            <Transformer
              ref={transformerRef}
              rotateEnabled
              keepRatio={false}
              borderStroke="#3b82f6"
              borderStrokeWidth={1.5}
              borderDash={[4, 4]}
              anchorStroke="#3b82f6"
              anchorFill="#ffffff"
              anchorSize={8}
              anchorCornerRadius={2}
              padding={2}
              boundBoxFunc={(oldBox, newBox) => {
                if (Math.abs(newBox.width) < 8 || Math.abs(newBox.height) < 8) {
                  return oldBox;
                }
                return newBox;
              }}
            />
          </Layer>
        </Stage>
        </div>
      )}
      <TextEditorOverlay />
    </div>
  );
}
