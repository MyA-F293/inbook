import { useEffect, useRef, useState } from 'react';
import type * as React from 'react';
import { cn } from '@/lib/utils';

interface ScrubbyInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  onCommitStart?: () => void;
  onCommitEnd?: () => void;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  suffix?: string;
  className?: string;
}

const clamp = (value: number, min?: number, max?: number) => {
  let next = value;
  if (min !== undefined) next = Math.max(min, next);
  if (max !== undefined) next = Math.min(max, next);
  return next;
};

const format = (value: number, precision: number) => {
  const rounded = Number(value.toFixed(precision));
  return String(rounded);
};

/**
 * Input angka khas aplikasi desain: label bisa digeser (scrub)
 * untuk menaik-turunkan nilai, dan input tetap bisa diketik.
 */
export function ScrubbyInput({
  label,
  value,
  onChange,
  onCommitStart,
  onCommitEnd,
  min,
  max,
  step = 1,
  precision = 0,
  suffix,
  className,
}: ScrubbyInputProps) {
  const [draft, setDraft] = useState(format(value, precision));
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    startX: number;
    startValue: number;
    moved: boolean;
  } | null>(null);
  const scrubbingRef = useRef(false);

  useEffect(() => {
    if (!editing) setDraft(format(value, precision));
  }, [value, precision, editing]);

  const emit = (next: number) => {
    onChange(clamp(Number(next.toFixed(precision + 2)), min, max));
  };

  const startScrub = (e: React.PointerEvent<HTMLSpanElement>) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startValue: Number(draft) || 0,
      moved: false,
    };
    scrubbingRef.current = true;
    onCommitStart?.();
  };

  const moveScrub = (e: React.PointerEvent<HTMLSpanElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const delta = e.clientX - drag.startX;
    if (Math.abs(delta) > 1) drag.moved = true;
    const multiplier = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
    emit(drag.startValue + delta * step * multiplier);
  };

  const endScrub = (e: React.PointerEvent<HTMLSpanElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    scrubbingRef.current = false;
    if (!drag.moved) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
    onCommitEnd?.();
  };

  const commitDraft = () => {
    setEditing(false);
    const parsed = Number(draft.replace(',', '.'));
    if (Number.isFinite(parsed) && draft.trim() !== '') {
      onCommitStart?.();
      emit(parsed);
      onCommitEnd?.();
    } else {
      setDraft(format(value, precision));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const direction = e.key === 'ArrowUp' ? 1 : -1;
      const multiplier = e.shiftKey ? 10 : 1;
      const base = Number(draft.replace(',', '.')) || 0;
      const next = clamp(
        Number((base + direction * step * multiplier).toFixed(precision + 2)),
        min,
        max,
      );
      setDraft(format(next, precision));
      onCommitStart?.();
      emit(next);
      onCommitEnd?.();
    }
    if (e.key === 'Escape') {
      setDraft(format(value, precision));
      setEditing(false);
      e.currentTarget.blur();
    }
  };

  return (
    <div
      className={cn(
        'group flex h-7 items-stretch overflow-hidden rounded-md border border-border/90 bg-background/60',
        'transition-[border-color,box-shadow,background-color] duration-150 hover:border-border focus-within:border-ring focus-within:bg-background/90 focus-within:ring-2 focus-within:ring-ring/25',
        className,
      )}
    >
      <span
        onPointerDown={startScrub}
        onPointerMove={moveScrub}
        onPointerUp={endScrub}
        onPointerCancel={endScrub}
        title="Geser kiri/kanan untuk mengubah nilai"
        className="flex cursor-ew-resize touch-none items-center border-r border-border/70 bg-muted/40 px-2 text-[10px] leading-none font-medium text-muted-foreground select-none transition-colors hover:bg-muted/80 hover:text-foreground"
      >
        {label}
      </span>
      <div className="flex min-w-0 flex-1 items-center">
        <input
          ref={inputRef}
          value={draft}
          inputMode="decimal"
          onChange={(e) => {
            setEditing(true);
            setDraft(e.target.value);
          }}
          onFocus={() => setEditing(true)}
          onBlur={commitDraft}
          onKeyDown={handleKeyDown}
          className="h-full w-full min-w-0 bg-transparent px-2 font-mono text-[11px] tabular-nums text-foreground outline-none"
        />
        {suffix && (
          <span className="pr-1.5 font-mono text-[10px] text-muted-foreground/80">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}
