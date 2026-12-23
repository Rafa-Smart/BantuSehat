'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';

const OUTPUT_WIDTH = 900;
const OUTPUT_HEIGHT = 600;

export interface ImageFocusEditorHandle {
  exportFocusedFile: () => Promise<File>;
}

interface ImageFocusEditorProps {
  file: File;
  disabled?: boolean;
  mode: 'skin' | 'wound';
}

interface Point {
  x: number;
  y: number;
}

function pointerToCanvas(event: ReactPointerEvent<HTMLCanvasElement>): Point {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (OUTPUT_WIDTH / rect.width),
    y: (event.clientY - rect.top) * (OUTPUT_HEIGHT / rect.height),
  };
}

interface ImageFocusZoomControlsProps {
  mode: 'skin' | 'wound';
  zoom: number;
  disabled: boolean;
  isReady: boolean;
  onZoomChange: (nextZoom: number) => void;
  onReset: () => void;
}

function ImageFocusZoomControls({ mode, zoom, disabled, isReady, onZoomChange, onReset }: ImageFocusZoomControlsProps) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <label htmlFor={`scan-zoom-${mode}`} className="text-[11px] font-bold text-navy-800 shrink-0">
        Perbesar area
      </label>
      <input
        id={`scan-zoom-${mode}`}
        type="range"
        min={1}
        max={3}
        step={0.05}
        value={zoom}
        disabled={disabled || !isReady}
        onChange={(event) => onZoomChange(Number(event.target.value))}
        className="min-h-11 w-full accent-navy-800"
      />
      <button
        type="button"
        disabled={disabled || !isReady}
        onClick={onReset}
        className="min-h-11 rounded-xl border border-sky-200 bg-white px-3 text-xs font-bold text-navy-800 hover:bg-sky-50 disabled:opacity-50"
      >
        Reset
      </button>
    </div>
  );
}

export const ImageFocusEditor = forwardRef<ImageFocusEditorHandle, ImageFocusEditorProps>(
  function ImageFocusEditor({ file, disabled = false, mode }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imageRef = useRef<HTMLImageElement | null>(null);
    const dragStartRef = useRef<{ pointer: Point; offset: Point } | null>(null);
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
    const [loadedFile, setLoadedFile] = useState<File | null>(null);
    const isReady = loadedFile === file; // file baru otomatis belum siap sampai gambarnya termuat

    const clampOffset = useCallback((candidate: Point, nextZoom = zoom): Point => {
      const image = imageRef.current;
      if (!image) return { x: 0, y: 0 };
      const coverScale = Math.max(
        OUTPUT_WIDTH / image.naturalWidth,
        OUTPUT_HEIGHT / image.naturalHeight,
      );
      const drawnWidth = image.naturalWidth * coverScale * nextZoom;
      const drawnHeight = image.naturalHeight * coverScale * nextZoom;
      const maxX = Math.max(0, (drawnWidth - OUTPUT_WIDTH) / 2);
      const maxY = Math.max(0, (drawnHeight - OUTPUT_HEIGHT) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, candidate.x)),
        y: Math.max(-maxY, Math.min(maxY, candidate.y)),
      };
    }, [zoom]);

    const draw = useCallback(() => {
      const canvas = canvasRef.current;
      const image = imageRef.current;
      if (!canvas || !image) return;
      const context = canvas.getContext('2d');
      if (!context) return;
      const coverScale = Math.max(
        OUTPUT_WIDTH / image.naturalWidth,
        OUTPUT_HEIGHT / image.naturalHeight,
      );
      const scale = coverScale * zoom;
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      context.clearRect(0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
      context.drawImage(
        image,
        (OUTPUT_WIDTH - width) / 2 + offset.x,
        (OUTPUT_HEIGHT - height) / 2 + offset.y,
        width,
        height,
      );
    }, [offset.x, offset.y, zoom]);

    useEffect(() => {
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        imageRef.current = image;
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        setLoadedFile(file);
      };
      image.onerror = () => setLoadedFile(null);
      image.src = objectUrl;
      return () => {
        imageRef.current = null;
        URL.revokeObjectURL(objectUrl);
      };
    }, [file]);

    useEffect(() => {
      draw();
    }, [draw, isReady]);

    useImperativeHandle(ref, () => ({
      exportFocusedFile: async () => {
        const canvas = canvasRef.current;
        if (!canvas || !imageRef.current || !isReady) {
          throw new Error('Foto belum siap. Tunggu sebentar lalu coba lagi.');
        }
        draw();
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (value) => value ? resolve(value) : reject(new Error('Area fokus tidak dapat diproses.')),
            'image/jpeg',
            0.92,
          );
        });
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'scan';
        return new File([blob], `${baseName}-area-fokus.jpg`, {
          type: 'image/jpeg',
          lastModified: Date.now(),
        });
      },
    }), [draw, file.name, isReady]);

    const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (disabled || !isReady) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      dragStartRef.current = { pointer: pointerToCanvas(event), offset };
    };

    const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
      const start = dragStartRef.current;
      if (!start || disabled) return;
      const pointer = pointerToCanvas(event);
      setOffset(clampOffset({
        x: start.offset.x + pointer.x - start.pointer.x,
        y: start.offset.y + pointer.y - start.pointer.y,
      }));
    };

    return (
      <div className="space-y-3" aria-label="Atur area fokus foto">
        <div className="relative overflow-hidden rounded-2xl border border-sky-300 bg-slate-950 shadow-inner">
          <canvas
            ref={canvasRef}
            width={OUTPUT_WIDTH}
            height={OUTPUT_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={() => { dragStartRef.current = null; }}
            onPointerCancel={() => { dragStartRef.current = null; }}
            className={`block aspect-[3/2] w-full touch-none ${disabled ? 'cursor-wait opacity-70' : 'cursor-grab active:cursor-grabbing'}`}
            aria-label={`Foto ${mode === 'skin' ? 'kulit' : 'luka'} yang dapat digeser untuk menentukan area analisis`}
          />
          <div className="pointer-events-none absolute inset-0 border-[3px] border-white/70 rounded-2xl">
            <div className="absolute left-1/2 top-1/2 h-8 w-px -translate-x-1/2 -translate-y-1/2 bg-white/90 shadow" />
            <div className="absolute left-1/2 top-1/2 h-px w-8 -translate-x-1/2 -translate-y-1/2 bg-white/90 shadow" />
            <span className="absolute left-3 top-3 rounded-full bg-slate-950/75 px-2.5 py-1 text-[10px] font-bold text-white">
              Area yang akan dikirim ke AI
            </span>
          </div>
        </div>
        <ImageFocusZoomControls
          mode={mode}
          zoom={zoom}
          disabled={disabled}
          isReady={isReady}
          onZoomChange={(nextZoom) => {
            setZoom(nextZoom);
            setOffset((current) => clampOffset(current, nextZoom));
          }}
          onReset={() => {
            setZoom(1);
            setOffset({ x: 0, y: 0 });
          }}
        />
        <p className="text-[11px] leading-relaxed text-text-muted">
          Geser foto dan atur pembesaran sampai {mode === 'skin' ? 'lesi kulit' : 'tepi serta dasar luka'} berada di tengah. Hanya potongan yang terlihat ini yang dianalisis.
        </p>
      </div>
    );
  },
);
