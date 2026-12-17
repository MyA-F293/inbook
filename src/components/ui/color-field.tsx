import { useState } from 'react';
import { Input } from './input';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { cn } from '@/lib/utils';

const SWATCHES = [
  '#111827',
  '#374151',
  '#6b7280',
  '#ffffff',
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#84cc16',
  '#22c55e',
  '#14b8a6',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#ec4899',
];

interface ColorFieldProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function ColorField({ value, onChange, className }: ColorFieldProps) {
  const [draft, setDraft] = useState(value);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex h-7 w-full items-center gap-2 rounded-md border border-border/90 bg-background/60 px-2 text-left transition-[border-color,box-shadow,background-color] duration-150',
            'hover:border-border hover:bg-background/80 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
            className,
          )}
        >
          <span
            className="size-4 shrink-0 rounded-[4px] border border-white/20 shadow-xs"
            style={{ backgroundColor: value }}
          />
          <span className="truncate font-mono text-[11px] tabular-nums text-foreground/90 uppercase">
            {value}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56">
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={value}
            onChange={(e) => {
              setDraft(e.target.value);
              onChange(e.target.value);
            }}
            className="size-8 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
          />
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(draft)) onChange(draft);
              else setDraft(value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            className="font-mono uppercase"
          />
        </div>
        <div className="mt-2.5 grid grid-cols-7 gap-1.5">
          {SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              title={color}
              onClick={() => {
                setDraft(color);
                onChange(color);
              }}
              className={cn(
                'size-5 rounded-[4px] border border-white/15 transition-transform duration-150 hover:scale-110',
                value.toLowerCase() === color.toLowerCase() &&
                  'ring-2 ring-ring ring-offset-1 ring-offset-popover',
              )}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
