import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PanduanPage from '@/app/panduan/page';
import { loadParityCases } from './parity-fixtures';

// Mengambil judul h2/h3 dari hasil render halaman web (bukan dari teks sumber, karena
// judul bisa berasal dari komponen atau data), lalu mendekode entitas HTML.
function webPanduanHeadings(): string[] {
  const html = renderToStaticMarkup(<PanduanPage />);
  const headings: string[] = [];
  const re = /<h([23])[^>]*>([\s\S]*?)<\/h\1>/g;
  for (const m of html.matchAll(re)) {
    headings.push(
      (m[2] ?? '')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .trim(),
    );
  }
  return headings;
}

describe('parity: panduan (judul halaman)', () => {
  for (const c of loadParityCases('panduan')) {
    it(`${c.file}: ${c.description}`, () => {
      expect(webPanduanHeadings()).toEqual((c.expected as { headings: string[] }).headings);
    });
  }
});
