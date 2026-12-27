import { AMSLER_GRID_DIMENSION } from '@/domain/services/vision-suite';
import type { SpiralPoint } from '@/domain/services/motor-assessment';

const SVG_OPEN = (size: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`;
const AMSLER_COLOR: Record<string, string> = { wavy: '#fbbf24', scotoma: '#f43f5e', blur: '#94a3b8' };

/** Kisi Amsler dengan kotak yang ditandai pasien (warna per jenis gangguan), sebagai SVG mandiri. */
export function amslerSvgMarkup(marks: Readonly<Record<string, string>>, size = 160): string {
  const n = AMSLER_GRID_DIMENSION;
  const cell = size / n;
  const filled = Object.entries(marks).map(([key, type]) => {
    const m = /^R(\d+)C(\d+)$/.exec(key);
    return m ? `<rect x="${(Number(m[2]) * cell).toFixed(2)}" y="${(Number(m[1]) * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" fill="${AMSLER_COLOR[type] ?? '#94a3b8'}"/>` : '';
  }).join('');
  const lines = Array.from({ length: n + 1 }, (_, i) => `<path d="M${(i * cell).toFixed(2)} 0V${size}M0 ${(i * cell).toFixed(2)}H${size}" stroke="#334155" stroke-width="0.6" fill="none"/>`).join('');
  return `${SVG_OPEN(size)}<rect width="${size}" height="${size}" fill="#fff"/>${filled}${lines}</svg>`;
}

/** Spiral panduan (abu-abu) dan goresan pasien (biru), dalam kanvas gambar berukuran [canvas] piksel. */
export function spiralSvgMarkup(points: readonly SpiralPoint[], canvas: number): string {
  const c = canvas / 2;
  const guide = Array.from({ length: 181 }, (_, i) => {
    const a = (i / 180) * 6 * Math.PI;
    const r = 8 + 6 * a;
    return `${(c + r * Math.cos(a)).toFixed(1)},${(c + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  const trace = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return `${SVG_OPEN(canvas)}<rect width="${canvas}" height="${canvas}" fill="#fff"/>`
    + `<polyline points="${guide}" fill="none" stroke="#cbd5e1" stroke-width="2"/>`
    + `<polyline points="${trace}" fill="none" stroke="#1d4ed8" stroke-width="2" stroke-linejoin="round"/></svg>`;
}
