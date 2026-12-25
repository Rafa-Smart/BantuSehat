'use client';

import { useEffect } from 'react';
import { SHEET_EXTRA_LINKS, type IndexedDestination } from './dock-destinations';

interface DockMoreSheetProps {
  open: boolean;
  items: readonly IndexedDestination[];
  currentIndex: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}

/** Sheet "Menu lainnya": semua halaman yang tidak muat di menu "+", ditambah halaman bantuan. */
export function DockMoreSheet({ open, items, currentIndex, onSelect, onClose }: DockMoreSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div className="fnd-sheet" data-open={open} inert={!open}>
      <button type="button" tabIndex={-1} aria-hidden="true" className="fnd-scrim" onClick={onClose} />
      <section role="dialog" aria-label="Menu lainnya" className="fnd-sheet-panel">
        <span aria-hidden="true" className="fnd-sheet-handle" />
        <h2 className="fnd-sheet-title">Menu lainnya</h2>
        <ul className="fnd-sheet-list">
          {items.map(({ dest, index }) => {
            const Icon = dest.icon;
            return (
              <li key={dest.label}>
                <button
                  type="button"
                  className="fnd-sheet-item"
                  aria-current={index === currentIndex ? 'page' : undefined}
                  onClick={() => onSelect(index)}
                >
                  <Icon size={22} />
                  <span>{dest.label}</span>
                  <span aria-hidden="true" className="fnd-sheet-chevron">›</span>
                </button>
              </li>
            );
          })}
          {SHEET_EXTRA_LINKS.map(({ label, href }) => (
            <li key={href}>
              <a className="fnd-sheet-item" href={href} onClick={onClose}>
                <span className="fnd-sheet-dot" aria-hidden="true" />
                <span>{label}</span>
                <span aria-hidden="true" className="fnd-sheet-chevron">›</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
