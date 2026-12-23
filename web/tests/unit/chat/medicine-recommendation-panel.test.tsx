import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { MedicineRecommendationState } from '@/presentation/chat/chat-recommendation/use-medicine-recommendations';

let mockState: MedicineRecommendationState = { status: 'loading' };
vi.mock('@/presentation/chat/chat-recommendation/use-medicine-recommendations', () => ({
  useMedicineRecommendations: () => mockState,
}));

const { MedicineRecommendationPanel } = await import('@/presentation/chat/chat-recommendation/medicine-recommendation-panel');

const base = {
  ingredient: 'antasida',
  matchedName: 'Antasida',
  requiresPrescription: false,
  rationale: 'Membantu meredakan keluhan lambung.',
  evidenceQuote: 'antasida dapat meredakan keluhan nyeri ulu hati',
  evidenceSourceTitle: 'KMK 1186/2022',
  evidenceSourceUrl: 'https://kemkes.go.id/kmk-1186',
  products: [{ bpomRef: 'EREG10019512600019.05', name: 'Antasida', sourceUrl: 'https://cekbpom.pom.go.id/produk/EREG10019512600019/05/detail', registrationExpiresAt: '2028-01-01' }],
};

function render(state: MedicineRecommendationState) {
  mockState = state;
  return renderToString(<MedicineRecommendationPanel question="perut nyeri" onClose={() => {}} onOpenReminderDraft={() => {}} />);
}

describe('MedicineRecommendationPanel', () => {
  it('shows a loading message first', () => {
    expect(render({ status: 'loading' })).toContain('Mencari rujukan');
  });

  it('shows evidence, the BPOM product link, the review label, and the disclaimer for an ok result', () => {
    const html = render({ status: 'ready', result: { status: 'ok', recommendations: [base] } });
    expect(html).toContain('Antasida');
    expect(html).toContain('KMK 1186/2022');
    expect(html).not.toContain('diverifikasi');
    expect(html).toContain('/app/obat/EREG10019512600019.05');
    expect(html).toContain('tidak memuat dosis');
    expect(html).toContain('Buat pengingat');
  });

  it('marks prescription medicines as information only', () => {
    const html = render({ status: 'ready', result: { status: 'ok', recommendations: [{ ...base, requiresPrescription: true }] } });
    expect(html).toContain('Resep dokter · hanya informasi');
  });

  it('explains blocked and no-evidence states without showing medicines', () => {
    const blocked = render({ status: 'ready', result: { status: 'blocked', recommendations: [] } });
    expect(blocked).toContain('tidak ditampilkan');
    expect(blocked).toContain('119');
    const none = render({ status: 'ready', result: { status: 'no_evidence', recommendations: [] } });
    expect(none).toContain('Belum ada rujukan klinis');
    expect(none).not.toContain('Buat pengingat');
  });

  it('shows an alert on error', () => {
    expect(render({ status: 'error', message: 'Gagal memuat.' })).toContain('Gagal memuat.');
  });
});
