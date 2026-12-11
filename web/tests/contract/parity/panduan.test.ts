import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadParityCases } from './parity-fixtures';

// Mengambil judul h2/h3 langsung dari sumber halaman web (bukan salinan), lalu mendekode entitas HTML.
function webPanduanHeadings(): string[] {
  const source = readFileSync(
    path.join(process.cwd(), 'src/app/panduan/page.tsx'),
    'utf8',
  );
  const headings: string[] = [];
  const re = /<h([23])[^>]*>([\s\S]*?)<\/h\1>/g;
  for (const m of source.matchAll(re)) {
    headings.push(
      (m[2] ?? '')
        .replace(/\s+/g, ' ')
        .replace(/&amp;/g, '&')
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
