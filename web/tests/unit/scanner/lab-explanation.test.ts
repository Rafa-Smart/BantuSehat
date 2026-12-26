import { describe, expect, it } from 'vitest';
import { parseScanExplanation } from '@/domain/scanner/scan-explanation';

describe('penjelasan hasil lab', () => {
  it('mem-parse bagian penjelasan dari backend dan membuang bagian kosong', () => {
    const parsed = parseScanExplanation({
      notice: 'Bukan diagnosis.',
      sections: [
        {
          id: 'abnormal',
          title: 'Parameter di luar rentang',
          items: [{ text: 'Hemoglobin: 8.2 g/dL, di bawah rentang rujukan 12-15.5 g/dL.', source: 'aturan' }],
        },
        { id: 'kosong', title: 'Kosong', items: [] },
      ],
    });
    expect(parsed?.sections).toHaveLength(1);
    expect(parsed?.sections[0]?.items[0]?.source).toBe('aturan');
  });
});
