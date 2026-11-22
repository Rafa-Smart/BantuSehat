import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MedicineSearchBar } from '@/presentation/radar/medicine-search-bar';

describe('MedicineSearchBar Component', () => {
  it('renders search input and drug classification filters', () => {
    const html = renderToString(
      <MedicineSearchBar
        query=""
        onQueryChange={vi.fn()}
        selectedClass={null}
        onSelectClass={vi.fn()}
      />,
    );

    expect(html).toContain('Cari obat resmi BPOM');
    expect(html).toContain('Semua Golongan');
    expect(html).toContain('Obat Bebas (Hijau)');
    expect(html).toContain('Bebas Terbatas (Biru)');
    expect(html).toContain('Obat Keras (Merah - K)');
  });

  it('renders clear button when query has content', () => {
    const html = renderToString(
      <MedicineSearchBar
        query="paracetamol"
        onQueryChange={vi.fn()}
        selectedClass="Bebas"
        onSelectClass={vi.fn()}
      />,
    );

    expect(html).toContain('value="paracetamol"');
    expect(html).toContain('✕');
    expect(html).toContain('aria-pressed="true"');
  });
});
