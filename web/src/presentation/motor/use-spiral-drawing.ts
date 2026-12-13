'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { SpiralPoint } from '@/domain/services/motor-assessment';
import { CANVAS_SIZE, type MotorTab } from './motor-constants';
import { drawSpiralOnCanvas } from './spiral-canvas';

/**
 * Kanvas spiral: tangan aktif, titik goresan, penanganan pointer, dan efek gambar ulang saat tab/tangan berganti.
 * Efek ini membersihkan timer tapping, sehingga ref timer dibuat dan ditulis (cancelTapTimer) di hook yang sama
 * agar daftar dependensi efek lama (`[tab, spiralHand]`) tetap berlaku apa adanya. Hook ini juga sengaja
 * dipanggil lebih dulu daripada efek pemuatan riwayat (urutan efek lama).
 */
export function useSpiralDrawing({ tab }: { tab: MotorTab }) {
  const tapTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [spiralHand, setSpiralHand] = useState<'right' | 'left'>('right');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointsRef = useRef<SpiralPoint[]>([]);
  const drawingRef = useRef(false);
  const [pointCount, setPointCount] = useState(0);

  const drawSpiralCanvas = () => {
    drawSpiralOnCanvas(canvasRef.current, pointsRef.current);
  };

  useEffect(() => {
    drawSpiralCanvas();
    return () => {
      if (tapTimerRef.current) clearInterval(tapTimerRef.current);
    };
  }, [tab, spiralHand]);

  /** Hentikan dan lupakan timer tapping yang sedang berjalan. */
  const cancelTapTimer = () => {
    if (tapTimerRef.current) {
      clearInterval(tapTimerRef.current);
      tapTimerRef.current = null;
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore in synthetic tests
      }
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE;
    drawingRef.current = true;
    pointsRef.current = [{ x, y, timestampMs: Date.now() }];
    setPointCount(1);
    drawSpiralCanvas();
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE;
    pointsRef.current.push({ x, y, timestampMs: Date.now() });
    setPointCount(pointsRef.current.length);
    drawSpiralCanvas();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  /** Pilih tangan: titik dibersihkan tanpa menggambar ulang (efek yang menggambar saat tangan berganti). */
  const selectHand = (h: 'right' | 'left') => {
    setSpiralHand(h);
    pointsRef.current = [];
    setPointCount(0);
  };

  /** Kosongkan goresan lalu gambar ulang kanvas. */
  const clearStroke = () => {
    pointsRef.current = [];
    setPointCount(0);
    drawSpiralCanvas();
  };

  return {
    tapTimerRef,
    cancelTapTimer,
    spiralHand,
    canvasRef,
    pointsRef,
    pointCount,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    selectHand,
    clearStroke,
  };
}
