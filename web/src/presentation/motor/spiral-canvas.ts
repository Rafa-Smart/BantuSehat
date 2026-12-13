import type { SpiralPoint } from '@/domain/services/motor-assessment';
import { instantSpiralErr } from '@/domain/services/motor-screening-records';
import { CANVAS_SIZE } from './motor-constants';

/** Menggambar spiral acuan, titik pusat, dan goresan pengguna berkode warna di kanvas. */
export function drawSpiralOnCanvas(canvas: HTMLCanvasElement | null, pts: SpiralPoint[]): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cx = CANVAS_SIZE / 2;
  const cy = CANVAS_SIZE / 2;
  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 220; i += 1) {
    const theta = i * ((6 * Math.PI) / 220);
    const r = 8 + 6 * theta;
    const x = cx + r * Math.cos(theta);
    const y = cy + r * Math.sin(theta);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (let i = 1; i < pts.length; i += 1) {
    const p0 = pts[i - 1]!;
    const p1 = pts[i]!;
    const err = instantSpiralErr(p1.x, p1.y, cx, cy);
    ctx.strokeStyle = err <= 6 ? '#16a34a' : err <= 14 ? '#d97706' : '#e11d48';
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
}
