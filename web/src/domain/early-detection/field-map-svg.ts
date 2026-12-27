import type { VisualFieldTrace } from './visual-field-answer-sheet';

const QUADRANTS = [
  { key: 'upper_left', x: 0, y: 0 },
  { key: 'upper_right', x: 50, y: 0 },
  { key: 'lower_left', x: 0, y: 50 },
  { key: 'lower_right', x: 50, y: 50 },
] as const;

/** Peta luas pandangan satu mata: tiap kuadran diwarnai menurut kilat yang terlihat (hijau) atau terlewat (merah), titik tengah = fiksasi. */
export function fieldMapSvg(trace: VisualFieldTrace, size = 160): string {
  const cells = QUADRANTS.map((q) => {
    const shown = trace.trials.filter((t) => t.quadrant === q.key);
    const seen = shown.filter((t) => t.seen).length;
    const fill = shown.length === 0 ? '#e2e8f0' : seen === shown.length ? '#86efac' : seen === 0 ? '#fca5a5' : '#fde047';
    return `<rect x="${q.x}" y="${q.y}" width="50" height="50" fill="${fill}" stroke="#334155" stroke-width="0.6"/>`
      + `<text x="${q.x + 25}" y="${q.y + 30}" text-anchor="middle" font-size="12" font-weight="700" font-family="sans-serif" fill="#0f172a">${seen}/${shown.length}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">${cells}<circle cx="50" cy="50" r="3" fill="#0f172a"/></svg>`;
}
