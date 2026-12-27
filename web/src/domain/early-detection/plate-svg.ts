import { rgbToHex, type ColorPlate } from '@/domain/services/color-plate-generator';

/** SVG mandiri satu kartu warna (tanpa DOM), untuk diubah jadi gambar kecil di lembar jawaban. */
export function plateSvgMarkup(plate: ColorPlate): string {
  const dots = plate.dots.map((d) => `<circle cx="${d.x.toFixed(3)}" cy="${d.y.toFixed(3)}" r="${d.r.toFixed(3)}" fill="${rgbToHex(d.rgb)}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.05 -1.05 2.1 2.1" width="112" height="112"><rect x="-1.05" y="-1.05" width="2.1" height="2.1" fill="#1e293b"/>${dots}</svg>`;
}
