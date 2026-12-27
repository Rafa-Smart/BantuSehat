/** Ubah markup SVG menjadi gambar JPEG kecil (data URI) untuk lembar jawaban; kosong bila gagal. */
export async function svgToJpegDataUrl(svg: string, size = 112): Promise<string> {
  try {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('svg'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    canvas.getContext('2d')?.drawImage(img, 0, 0, size, size);
    URL.revokeObjectURL(url);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return '';
  }
}

/** Gambar kecil untuk banyak SVG sekaligus, urutannya sama dengan masukan. */
export function svgsToJpegDataUrls(svgs: readonly string[], size = 112): Promise<string[]> {
  return Promise.all(svgs.map((svg) => svgToJpegDataUrl(svg, size)));
}
