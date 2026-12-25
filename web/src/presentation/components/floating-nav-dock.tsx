'use client';

import { useCallback, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { DockActionMenu } from './floating-nav-dock-menu';
import { DockMoreSheet } from './floating-nav-dock-sheet';
import { DEFAULT_PRIMARY_LABELS, splitDestinations, splitMenu } from './dock-destinations';
import './floating-nav-dock.css';
import './floating-nav-dock-sheet.css';
import {
  AlarmIcon,
  CameraIcon,
  ChatIcon,
  DocumentIcon,
  HomeIcon,
  LocationIcon,
} from './icons';

export interface NavDestination {
  label: string;
  icon: (props: { size?: number; className?: string }) => ReactNode;
  path?: string;
}

export const DEFAULT_NAV_DESTINATIONS: NavDestination[] = [
  { label: 'Beranda', icon: HomeIcon, path: '/app' },
  { label: 'Chat AI', icon: ChatIcon, path: '/app/chat' },
  { label: 'Chats', icon: ChatIcon, path: '/app/chats' },
  { label: 'Pindai', icon: CameraIcon, path: '/app/pindai' },
  { label: 'Radar', icon: LocationIcon, path: '/app/radar' },
  { label: 'Pengingat', icon: AlarmIcon, path: '/app/pengingat' },
  { label: 'Catatan', icon: DocumentIcon, path: '/app/catatan' },
];

export interface FloatingNavDockProps {
  currentIndex: number;
  onIndexChanged: (index: number) => void;
  destinations?: NavDestination[];
  /** Label destinasi yang tampil di pill bila destinasi > 5; sisanya masuk menu "+". */
  primaryLabels?: readonly string[];
  highContrast?: boolean;
  /** Tidak dipakai lagi: dock kini satu baris dengan menu "+". Dipertahankan agar pemanggil lama tetap valid. */
  twoRows?: boolean;
  className?: string;
}

/** Dock navigasi kaca gelap seperti Flutter: pill ikon dengan penanda biru yang bergeser, plus tombol "+". */
export function FloatingNavDock({
  currentIndex,
  onIndexChanged,
  destinations = DEFAULT_NAV_DESTINATIONS,
  primaryLabels = DEFAULT_PRIMARY_LABELS,
  highContrast = false,
  className = '',
}: FloatingNavDockProps) {
  const menuId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const { primary, more } = splitDestinations(destinations, primaryLabels);
  const { menu, sheet } = splitMenu(more);
  const activeSlot = primary.findIndex((item) => item.index === currentIndex);
  const moreActive = more.some((item) => item.index === currentIndex);

  const select = (index: number) => {
    setMenuOpen(false);
    setSheetOpen(false);
    onIndexChanged(index);
  };

  return (
    <nav
      aria-label="Navigasi utama"
      data-high-contrast={highContrast || undefined}
      className={`fnd fixed bottom-0 inset-x-0 z-50 pointer-events-none ${className}`}
    >
      {more.length > 0 && (
        <DockActionMenu
          id={menuId}
          open={menuOpen}
          items={menu}
          currentIndex={currentIndex}
          onSelect={select}
          onClose={closeMenu}
          onOpenSheet={sheet.length > 0 ? () => { setMenuOpen(false); setSheetOpen(true); } : undefined}
        />
      )}
      {sheet.length > 0 && (
        <DockMoreSheet open={sheetOpen} items={sheet} currentIndex={currentIndex} onSelect={select} onClose={closeSheet} />
      )}
      <div className="fnd-bar">
        <div
          role="tablist"
          className="fnd-pill"
          style={{ '--n': primary.length, '--i': Math.max(activeSlot, 0) } as CSSProperties}
        >
          {activeSlot >= 0 && <span aria-hidden="true" className="fnd-indicator" />}
          {primary.map(({ dest, index }) => {
            const isSelected = index === currentIndex;
            const Icon = dest.icon;
            return (
              <button
                key={dest.label}
                type="button"
                role="tab"
                aria-selected={isSelected ? 'true' : 'false'}
                aria-label={dest.label}
                title={dest.label}
                onClick={() => select(index)}
                className="fnd-tab"
              >
                <Icon size={24} className="fnd-icon" />
              </button>
            );
          })}
        </div>
        {more.length > 0 && (
          <button
            type="button"
            className="fnd-more"
            data-active={moreActive || undefined}
            aria-label="Menu aksi"
            title="Menu aksi"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" className="fnd-plus">
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            </svg>
          </button>
        )}
      </div>
    </nav>
  );
}
