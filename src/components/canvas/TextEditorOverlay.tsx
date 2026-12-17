import { useCallback, useEffect, useRef, useState } from 'react';
import { useEditorStore } from '../../store/useEditorStore';

/**
 * Tahap 3: textarea HTML transparan di atas kanvas saat teks di-double klik.
 * Posisi, ukuran, font, dan rotasi disamakan dengan node Konva.
 */
export function TextEditorOverlay() {
  const editingId = useEditorStore((s) => s.editingId);
  const page = useEditorStore((s) => s.page);
  const zoom = useEditorStore((s) => s.zoom);
  const pan = useEditorStore((s) => s.pan);
  const updateElement = useEditorStore((s) => s.updateElement);
  const endEdit = useEditorStore((s) => s.endEdit);

  const element = page.elements.find((el) => el.id === editingId);
  const textElement = element?.type === 'text' ? element : null;

  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (!textElement) return;
    finishedRef.current = false;
    setValue(textElement.text);
    const node = textareaRef.current;
    if (node) {
      node.focus();
      node.select();
    }
    // Hanya reset saat objek yang diedit berganti.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textElement?.id]);

  const commit = useCallback(() => {
    if (!textElement || finishedRef.current) return;
    finishedRef.current = true;
    const measuredHeight = textareaRef.current
      ? textareaRef.current.scrollHeight / zoom
      : textElement.height;
    updateElement(textElement.id, {
      text: value,
      height: Math.max(textElement.fontSize, measuredHeight),
      ...(textElement.semanticRole === 'subchapter-title'
        ? (() => {
            const match = value.match(/^(\d+(?:\.\d+)*)\s*(.+)$/);
            return {
              subchapterNumber: match?.[1],
              subchapterTitleId: match?.[2],
            };
          })()
        : {}),
    });
    endEdit();
  }, [textElement, value, zoom, updateElement, endEdit]);

  if (!textElement) return null;

  const fontSize = textElement.fontSize * zoom;
  const height = Math.max(textElement.lineHeight * fontSize * 1.2, textElement.height * zoom);
  const styleToken = textElement.fontStyle ?? 'normal';
  const isBold = styleToken.includes('bold');
  const isItalic = styleToken.includes('italic');

  const isLightFill = (() => {
    const hex = textElement.fill.trim();
    const match = hex.match(/^#([0-9a-f]{6})$/i);
    if (!match) return false;
    const n = parseInt(match[1], 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 205;
  })();

  return (
    <textarea
      ref={textareaRef}
      className={`absolute z-10 m-0 resize-none overflow-hidden border-none p-0 shadow-lg outline-2 outline-primary ${
        isLightFill ? 'bg-slate-900/90' : 'bg-white/95'
      }`}
      value={value}
      spellCheck={false}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          commit();
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          commit();
        }
        e.stopPropagation();
      }}
      style={{
        left: pan.x + textElement.x * zoom,
        top: pan.y + textElement.y * zoom,
        width: textElement.width * zoom,
        height,
        fontSize,
        fontFamily: textElement.fontFamily,
        fontWeight: isBold ? 700 : 400,
        fontStyle: isItalic ? 'italic' : 'normal',
        lineHeight: textElement.lineHeight,
        color: textElement.fill,
        textAlign: textElement.align,
        transform: `rotate(${textElement.rotation}deg)`,
        transformOrigin: 'top left',
      }}
    />
  );
}
