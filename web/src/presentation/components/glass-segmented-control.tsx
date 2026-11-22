import type { KeyboardEvent, ReactNode } from 'react';

export interface SegmentItem {
  label: string;
  icon?: ReactNode;
}

export interface GlassSegmentedControlProps {
  items: SegmentItem[];
  selectedIndex: number;
  onChanged: (index: number) => void;
  enabled?: boolean;
  stacked?: boolean;
  highContrast?: boolean;
  className?: string;
}

export function GlassSegmentedControl({
  items,
  selectedIndex,
  onChanged,
  enabled = true,
  stacked = false,
  highContrast = false,
  className = '',
}: GlassSegmentedControlProps) {
  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (!enabled) return;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIndex = (currentIndex + 1) % items.length;
      onChanged(nextIndex);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIndex = (currentIndex - 1 + items.length) % items.length;
      onChanged(prevIndex);
    }
  };

  return (
    <div
      role="tablist"
      aria-orientation={stacked ? 'vertical' : 'horizontal'}
      className={`p-1 rounded-[16px] transition-all ${
        stacked ? 'flex flex-col gap-1' : 'flex items-center gap-1 w-full'
      } ${
        highContrast
          ? 'bg-white border-[1.5px] border-text-main shadow-none'
          : 'bg-white/70 backdrop-blur-[12px] border border-white/80 shadow-[0_4px_16px_rgba(42,86,96,0.06)]'
      } ${className}`}
      style={
        highContrast
          ? undefined
          : {
              backgroundColor: 'rgba(255, 255, 255, 0.7)',
              borderColor: 'rgba(255, 255, 255, 0.8)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
            }
      }
    >
      {items.map((item, index) => {
        const isSelected = index === selectedIndex;

        return (
          <button
            key={item.label}
            type="button"
            role="tab"
            disabled={!enabled}
            aria-selected={isSelected ? 'true' : 'false'}
            aria-disabled={!enabled ? 'true' : undefined}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => enabled && onChanged(index)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={`min-h-[40px] px-3 py-2 rounded-[13px] flex items-center justify-center gap-2 flex-1 transition-all duration-180 select-none text-[13px] leading-tight ${
              !enabled
                ? 'opacity-50 cursor-not-allowed text-text-muted'
                : isSelected
                ? 'bg-navy-800 text-white font-semibold shadow-sm focus-visible:outline-2 focus-visible:outline-sky-400'
                : highContrast
                ? 'bg-transparent text-text-main hover:bg-slate-100 font-medium'
                : 'bg-transparent text-text-body hover:text-text-main hover:bg-white/40 font-medium'
            }`}
          >
            {item.icon ? (
              <span className="shrink-0 flex items-center justify-center">{item.icon}</span>
            ) : null}
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
