'use client';

import { useEffect } from 'react';
import { accentFor, type IndexedDestination } from './dock-destinations';

interface DockActionMenuProps {
  id: string;
  open: boolean;
  items: readonly IndexedDestination[];
  currentIndex: number;
  onSelect: (index: number) => void;
  onClose: () => void;
  /** Bila diisi, baris "Lainnya" ditambahkan di paling bawah menu. */
  onOpenSheet?: () => void;
}

/** Menu "+" dock: latar redup, lalu pill kaca muncul bertahap dari yang paling dekat dock. */
export function DockActionMenu({ id, open, items, currentIndex, onSelect, onClose, onOpenSheet }: DockActionMenuProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div className="fnd-menu" data-open={open} inert={!open}>
      <button type="button" tabIndex={-1} aria-hidden="true" className="fnd-scrim" onClick={onClose} />
      <ul id={id} className="fnd-menu-list">
        {items.map(({ dest, index }, order) => {
          const Icon = dest.icon;
          return (
            <li key={dest.label} style={{ ['--rank' as string]: items.length - (onOpenSheet ? 0 : 1) - order }}>
              <button
                type="button"
                className="fnd-row"
                aria-current={index === currentIndex ? 'page' : undefined}
                onClick={() => onSelect(index)}
              >
                <span className="fnd-row-icon" style={{ background: accentFor(dest.label) }}>
                  <Icon size={22} />
                </span>
                <span className="fnd-row-label">{dest.label}</span>
              </button>
            </li>
          );
        })}
        {onOpenSheet && (
          <li style={{ ['--rank' as string]: 0 }}>
            <button type="button" className="fnd-row" onClick={onOpenSheet}>
              <span className="fnd-row-icon" style={{ background: '#104D64' }}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor">
                  <rect x="4" y="4" width="6" height="6" rx="1.5" /><rect x="14" y="4" width="6" height="6" rx="1.5" />
                  <rect x="4" y="14" width="6" height="6" rx="1.5" /><rect x="14" y="14" width="6" height="6" rx="1.5" />
                </svg>
              </span>
              <span className="fnd-row-label">Lainnya</span>
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
