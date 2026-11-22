import {
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
  useCallback,
  useRef,
  useState,
} from 'react';
import { FrostedGlassCard } from './frosted-glass-card';
import { SplitSliderIcon } from './icons';

export interface FocusOverlayComparisonSliderProps {
  originalImageUrl: string;
  overlayImageUrl?: string;
  initialPosition?: number;
  height?: number | string;
  title?: string;
  className?: string;
  highContrast?: boolean;
}

export function FocusOverlayComparisonSlider({
  originalImageUrl,
  overlayImageUrl,
  initialPosition = 0.5,
  height = 260,
  title = 'Perbandingan foto',
  className = '',
  highContrast = false,
}: FocusOverlayComparisonSliderProps) {
  const [position, setPosition] = useState(
    Math.min(1, Math.max(0, initialPosition))
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);

  const updatePositionFromClientX = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width === 0) return;
    const newPos = (clientX - rect.left) / rect.width;
    setPosition(Math.min(1, Math.max(0, newPos)));
  }, []);

  const handleMouseDown = (e: ReactMouseEvent) => {
    isDraggingRef.current = true;
    updatePositionFromClientX(e.clientX);

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (isDraggingRef.current) {
        updatePositionFromClientX(moveEvent.clientX);
      }
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const handleTouchStart = (e: ReactTouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    isDraggingRef.current = true;
    updatePositionFromClientX(touch.clientX);

    const onTouchMove = (moveEvent: TouchEvent) => {
      const moveTouch = moveEvent.touches[0];
      if (isDraggingRef.current && moveTouch) {
        updatePositionFromClientX(moveTouch.clientX);
      }
    };

    const onTouchEnd = () => {
      isDraggingRef.current = false;
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };

    window.addEventListener('touchmove', onTouchMove);
    window.addEventListener('touchend', onTouchEnd);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      setPosition((prev) => Math.max(0, prev - 0.05));
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      setPosition((prev) => Math.min(1, prev + 0.05));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setPosition(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setPosition(1);
    }
  };

  const percentage = Math.round(position * 100);
  const containerHeight = typeof height === 'number' ? `${height}px` : height;

  return (
    <FrostedGlassCard padding="p-3" className={className} highContrast={highContrast}>
      <div className="flex items-center justify-between w-full mb-2 px-1">
        <h3 className="text-[14.5px] font-semibold text-text-main leading-none">
          {title}
        </h3>
        <span
          className={`px-2 py-[3px] rounded-full text-[11px] font-semibold tracking-wide ${
            highContrast
              ? 'bg-white text-text-main border border-text-main'
              : 'bg-sky-500/15 text-navy-800'
          }`}
        >
          Geser pembatas
        </span>
      </div>

      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
        className="relative w-full rounded-[16px] overflow-hidden select-none cursor-ew-resize bg-slate-900"
        style={{ height: containerHeight }}
      >
        {/* Layer 1: Gambar Asli (Base) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={originalImageUrl}
          alt="Foto Asli"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />

        {/* Layer 2: Overlay AI (Clipped) */}
        {overlayImageUrl ? (
          <div
            className="absolute inset-0 overflow-hidden pointer-events-none"
            style={{ width: `${percentage}%` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={overlayImageUrl}
              alt="Deteksi AI"
              style={{
                width: containerRef.current?.getBoundingClientRect().width ?? '100%',
                maxWidth: 'none',
              }}
              className="absolute inset-0 h-full object-cover"
            />
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-4">
            <span className="bg-navy-800/80 text-white text-xs px-3 py-1.5 rounded-full backdrop-blur-sm">
              Overlay deteksi belum tersedia
            </span>
          </div>
        )}

        {/* Lencana Identifikasi Foto Asli & Deteksi AI */}
        <div className="absolute bottom-2 left-2 pointer-events-none z-10">
          <span className="bg-black/60 backdrop-blur-md text-white text-[10px] font-semibold px-2 py-1 rounded-md">
            Foto Asli
          </span>
        </div>
        <div className="absolute bottom-2 right-2 pointer-events-none z-10">
          <span className="bg-black/60 backdrop-blur-md text-white text-[10px] font-semibold px-2 py-1 rounded-md">
            Deteksi AI
          </span>
        </div>

        {/* Garis Pembatas dan Thumb Slider Aksesibel */}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Pembatas perbandingan gambar"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          onKeyDown={handleKeyDown}
          className="absolute top-0 bottom-0 -ml-[1px] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 z-20"
          style={{ left: `${percentage}%` }}
        >
          {/* Garis vertikal pemisah */}
          <div
            className={`w-[2px] h-full ${
              highContrast ? 'bg-navy-800' : 'bg-white shadow-[0_0_8px_rgba(0,0,0,0.5)]'
            }`}
          />

          {/* Handle tombol lingkaran */}
          <div
            className={`absolute w-9 h-9 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95 ${
              highContrast
                ? 'bg-white text-text-main border-2 border-text-main shadow-none'
                : 'bg-white/95 text-navy-800 shadow-lg border border-white backdrop-blur-sm'
            }`}
          >
            <SplitSliderIcon size={18} />
          </div>
        </div>
      </div>
    </FrostedGlassCard>
  );
}
