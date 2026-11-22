'use client';

import type { ReactNode } from 'react';
import {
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
  { label: 'Chat', icon: ChatIcon, path: '/app/chat' },
  { label: 'Pindai', icon: CameraIcon, path: '/app/pindai' },
  { label: 'Radar', icon: LocationIcon, path: '/app/radar' },
  { label: 'Catatan', icon: DocumentIcon, path: '/app/catatan' },
];

export interface FloatingNavDockProps {
  currentIndex: number;
  onIndexChanged: (index: number) => void;
  destinations?: NavDestination[];
  highContrast?: boolean;
  twoRows?: boolean;
  className?: string;
}

export function FloatingNavDock({
  currentIndex,
  onIndexChanged,
  destinations = DEFAULT_NAV_DESTINATIONS,
  highContrast = false,
  twoRows = false,
  className = '',
}: FloatingNavDockProps) {
  return (
    <nav
      aria-label="Navigasi utama"
      className={`fixed bottom-0 inset-x-0 z-50 px-[15px] pt-2 pb-[14px] pointer-events-none flex justify-center ${className}`}
    >
      <div
        className={`pointer-events-auto w-full max-w-md rounded-[24px] p-[6px] transition-all duration-200 ${
          highContrast
            ? 'bg-white border-[1.5px] border-text-main shadow-none'
            : 'bg-white/94 backdrop-blur-[16px] border border-white/96 shadow-[0_12px_32px_rgba(11,58,79,0.12)]'
        }`}
        style={
          highContrast
            ? undefined
            : {
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                borderColor: 'rgba(255, 255, 255, 0.96)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
              }
        }
      >
        <div
          role="tablist"
          className={twoRows ? 'grid grid-cols-3 gap-1.5' : 'flex items-center justify-between gap-1'}
        >
          {destinations.map((dest, index) => {
            const isSelected = index === currentIndex;
            const IconComponent = dest.icon;

            return (
              <button
                key={dest.label}
                type="button"
                role="tab"
                aria-selected={isSelected ? 'true' : 'false'}
                aria-label={dest.label}
                title={dest.label}
                onClick={() => onIndexChanged(index)}
                className={`flex-1 min-w-0 rounded-[18px] py-[7px] px-[2px] flex flex-col items-center justify-center transition-all duration-180 select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-500 ${
                  isSelected
                    ? 'bg-sky-100 text-navy-800'
                    : highContrast
                    ? 'bg-transparent text-text-main hover:bg-slate-100'
                    : 'bg-transparent text-text-muted hover:text-text-main'
                }`}
              >
                <IconComponent
                  size={21}
                  className={isSelected ? 'text-navy-800' : highContrast ? 'text-text-main' : 'text-text-muted'}
                />
                <span
                  className={`mt-[3px] text-[9.5px] text-center leading-none tracking-tight block truncate max-w-full px-1 ${
                    isSelected ? 'font-bold text-navy-800' : 'font-medium'
                  }`}
                >
                  {dest.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
