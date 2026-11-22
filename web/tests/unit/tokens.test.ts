import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CSS_TARGET,
  DART_SOURCE,
  buildTokensCss,
  parseDartColors,
  toKebab,
} from '../../scripts/sync-design-tokens.mjs';

const SAMPLE = `
  static const Color canvasBg = Color(0xFFE8EFF4);
  static const Color navy950 = Color(0xFF061D2B);
  static const Color overlay = Color(0x80112233);
  static const Color rose500 = triageRed;
  static const Color triageRed = Color(0xFFB42335); // merah
`;

describe('design tokens', () => {
  it('mengubah nama camelCase/angka menjadi kebab-case', () => {
    expect(toKebab('navy950')).toBe('navy-950');
    expect(toKebab('canvasGradStart')).toBe('canvas-grad-start');
    expect(toKebab('bpomBebas')).toBe('bpom-bebas');
    expect(toKebab('textMain')).toBe('text-main');
  });

  it('mem-parsing literal warna (ARGB -> hex) dan alias', () => {
    expect([...parseDartColors(SAMPLE)]).toEqual([
      ['canvasBg', '#e8eff4'],
      ['navy950', '#061d2b'],
      ['overlay', '#11223380'],
      ['triageRed', '#b42335'],
      ['rose500', '#b42335'],
    ]);
  });

  it('membangun CSS @theme static dengan variabel warna', () => {
    const css = buildTokensCss(SAMPLE);
    expect(css).toContain('@theme static {');
    expect(css).toContain('--color-navy-950: #061d2b;');
    expect(css).toContain('--gradient-canvas:');
  });

  it('tokens.css selalu sinkron dengan app_colors.dart', () => {
    const expected = buildTokensCss(readFileSync(DART_SOURCE, 'utf8'));
    expect(readFileSync(CSS_TARGET, 'utf8')).toBe(expected);
  });
});
