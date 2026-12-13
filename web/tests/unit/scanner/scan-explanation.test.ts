import { describe, expect, it } from 'vitest';
import { parseScanExplanation } from '@/domain/scanner/scan-explanation';

describe('parseScanExplanation', () => {
  it('keeps valid sections and drops items with unknown source', () => {
    const result = parseScanExplanation({
      notice: 'Ini bukan diagnosis',
      sections: [
        {
          id: 'temuan',
          title: 'Yang terbaca dari foto',
          items: [
            { text: 'Bercak cokelat', source: 'ai' },
            { text: 'dikarang', source: 'lain' },
          ],
        },
        { id: 'kosong', title: 'Kosong', items: [] },
      ],
    });
    expect(result?.sections).toHaveLength(1);
    expect(result?.sections[0]?.items).toEqual([{ text: 'Bercak cokelat', source: 'ai' }]);
  });

  it('returns undefined for missing or malformed data instead of inventing content', () => {
    expect(parseScanExplanation(undefined)).toBeUndefined();
    expect(parseScanExplanation({ sections: 'x' })).toBeUndefined();
    expect(parseScanExplanation({ sections: [] })).toBeUndefined();
  });
});
