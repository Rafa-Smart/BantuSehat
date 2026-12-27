import type { AcuityDirection } from '@/domain/services/visual-acuity-staircase';

export type OptotypeKind = 'tumbling_e' | 'landolt_c';

const E_ANGLE: Record<AcuityDirection, number> = { up: -90, right: 0, down: 90, left: 180 };
const C_ANGLE: Record<AcuityDirection, number> = { right: 0, down: 90, left: 180, up: 270 };

function frame(viewBox: string, size: number, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}"><rect x="-10" y="-10" width="200" height="200" fill="#fff"/>${body}</svg>`;
}

/** Simbol uji ketajaman (huruf E berputar atau cincin Landolt) menghadap [direction]; sama dengan yang tampil di layar. */
export function optotypeSvg(kind: OptotypeKind, direction: AcuityDirection, size = 56): string {
  if (kind === 'landolt_c') {
    const half = Math.asin(10 / 40);
    const p = (a: number) => `${(50 + 40 * Math.cos(a)).toFixed(3)} ${(50 + 40 * Math.sin(a)).toFixed(3)}`;
    const arc = `<path d="M ${p(half)} A 40 40 0 1 1 ${p(-half)}" fill="none" stroke="#0f172a" stroke-width="20"/>`;
    return frame('-10 -10 120 120', size, `<g transform="rotate(${C_ANGLE[direction]} 50 50)">${arc}</g>`);
  }
  const bars = '<rect x="0" y="0" width="1" height="5"/><rect x="0" y="0" width="5" height="1"/><rect x="0" y="2" width="5" height="1"/><rect x="0" y="4" width="5" height="1"/>';
  return frame('-1 -1 7 7', size, `<g transform="rotate(${E_ANGLE[direction]} 2.5 2.5)" fill="#0f172a">${bars}</g>`);
}

/** Satu huruf dengan warna abu-abu [gray] (0–255) di atas putih, sesuai tingkat kontras yang ditampilkan. */
export function letterSvg(letter: string, gray: number, size = 56): string {
  const g = Math.max(0, Math.min(255, Math.round(gray)));
  return frame('0 0 100 100', size, `<text x="50" y="76" font-family="sans-serif" font-weight="800" font-size="80" text-anchor="middle" fill="rgb(${g},${g},${g})">${letter.replace(/[^A-Za-z0-9]/g, '')}</text>`);
}

/** Piringan astigmatisme: garis jam 1–12; jam yang dipilih pasien sebagai lebih gelap ditandai merah. */
export function dialSvg(markedHours: readonly number[], size = 160): string {
  const lines = Array.from({ length: 12 }, (_, i) => {
    const h = i + 1;
    const a = ((h * 30 - 90) * Math.PI) / 180;
    const on = markedHours.includes(h);
    const pt = (r: number) => `${(120 + Math.cos(a) * r).toFixed(1)}`;
    const py = (r: number) => `${(120 + Math.sin(a) * r).toFixed(1)}`;
    return `<line x1="${pt(20)}" y1="${py(20)}" x2="${pt(96)}" y2="${py(96)}" stroke="${on ? '#e11d48' : '#061d2b'}" stroke-width="${on ? 4 : 2.4}" stroke-linecap="round"/>`
      + `<text x="${pt(109)}" y="${(120 + Math.sin(a) * 109 + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-family="sans-serif" fill="${on ? '#e11d48' : '#4d6977'}">${h}</text>`;
  }).join('');
  return frame('0 0 240 240', size, `${lines}<circle cx="120" cy="120" r="4" fill="#07394c"/>`);
}

/** Tampilan tes merah-hijau: susunan awal (atas) dan setelah ditukar (bawah), huruf E di tiap sisi. */
export function duochromeSvg(size = 160): string {
  const row = (y: number, left: string, right: string) => `<rect x="0" y="${y}" width="50" height="50" fill="${left}"/><rect x="50" y="${y}" width="50" height="50" fill="${right}"/>`
    + `<text x="25" y="${y + 34}" text-anchor="middle" font-size="26" font-weight="800" font-family="sans-serif">E</text><text x="75" y="${y + 34}" text-anchor="middle" font-size="26" font-weight="800" font-family="sans-serif">E</text>`;
  return frame('0 0 100 100', size, `${row(0, '#dc2626', '#15803d')}${row(50, '#15803d', '#dc2626')}`);
}

function wrapWords(text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (line && `${line} ${w}`.length > max) { out.push(line); line = w; } else { line = line ? `${line} ${w}` : w; }
  }
  if (line) out.push(line);
  return out;
}

/** Kalimat uji baca dekat pada ukuran relatif sesuai level J (J lebih besar = huruf lebih besar). */
export function jaegerSvg(sentence: string, level: number, size = 112): string {
  const font = 5 + level * 0.9;
  const lines = wrapWords(sentence, Math.max(8, Math.floor(100 / (font * 0.55))));
  const text = lines.map((l, i) => `<text x="4" y="${(font + i * font * 1.25 + 4).toFixed(1)}" font-size="${font.toFixed(1)}" font-family="serif" fill="#0f172a">${l.replace(/[<>&]/g, '')}</text>`).join('');
  return frame('0 0 100 100', size, text);
}

/** Satu kata Stroop berwarna tinta [inkCss] di atas putih, persis yang dilihat pasien. */
export function stroopSvg(word: string, inkCss: string, size = 56): string {
  return frame('0 0 100 100', size, `<text x="50" y="60" font-family="sans-serif" font-weight="800" font-size="${word.length > 5 ? 24 : 30}" text-anchor="middle" fill="${/^#[0-9a-f]{3,8}$/i.test(inkCss) ? inkCss : '#000'}">${word.replace(/[^A-Za-z]/g, '')}</text>`);
}
