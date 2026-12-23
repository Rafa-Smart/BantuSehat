import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '@/domain/entities/chat';
import { canRecommendMedicine } from '@/domain/chat/chat-recommendation-eligibility';
import { mapMedicineRecommendationResponse, recommendationToReminderDraft } from '@/domain/chat/chat-recommendation-mapper';

const product = {
  bpom_ref: 'EREG10019512600019.05',
  name: 'Antasida',
  source_url: 'https://cekbpom.pom.go.id/produk/EREG10019512600019/05/detail',
  registration_expires_at: '2028-01-01',
};
const medicine = {
  ingredient: 'antasida',
  matched_name: 'Antasida',
  requires_prescription: false,
  rationale: 'Membantu meredakan keluhan lambung.',
  evidence_quote: 'antasida dapat meredakan keluhan nyeri ulu hati',
  evidence_source_title: 'KMK 1186/2022',
  evidence_source_url: 'https://kemkes.go.id/kmk-1186',
  products: [product],
};

describe('mapMedicineRecommendationResponse', () => {
  it('maps a grounded recommendation', () => {
    const result = mapMedicineRecommendationResponse({ status: 'ok', recommendations: [medicine] });
    expect(result.status).toBe('ok');
    expect(result.recommendations[0]?.products[0]?.bpomRef).toBe('EREG10019512600019.05');
    expect(result.recommendations[0]).not.toHaveProperty('reviewedLabel');
  });

  it('rejects unknown statuses instead of guessing', () => {
    expect(() => mapMedicineRecommendationResponse({ status: 'maybe', recommendations: [] })).toThrow();
    expect(() => mapMedicineRecommendationResponse('bukan objek')).toThrow();
  });

  it('drops products that are not official BPOM links and medicines left without one', () => {
    const forged = { ...product, source_url: 'https://evil.example/produk/EREG1.05/detail' };
    const badRef = { ...product, bpom_ref: 'EREG1.05; drop' };
    const result = mapMedicineRecommendationResponse({
      status: 'ok',
      recommendations: [{ ...medicine, products: [forged, badRef] }, medicine],
    });
    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0]?.ingredient).toBe('antasida');
  });

  it('drops evidence links that are not https', () => {
    const result = mapMedicineRecommendationResponse({
      status: 'ok',
      recommendations: [{ ...medicine, evidence_source_url: 'http://insecure.example' }],
    });
    expect(result.recommendations).toHaveLength(0);
  });
});

function aiMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'm1',
    sender: 'ai',
    text: 'Jawaban',
    timestamp: new Date('2026-12-21T00:00:00Z'),
    urgency: 'green',
    isEmergency: false,
    citations: [{ sourceTitle: 'KMK 1186/2022', sourceChapter: 'Dispepsia', pageNumber: 12, sourceUrl: 'https://kemkes.go.id/kmk-1186' }],
    ...overrides,
  } as ChatMessage;
}

describe('canRecommendMedicine', () => {
  it('allows a cited, non-emergency answer when the feature is on', () => {
    expect(canRecommendMedicine(aiMessage(), true)).toBe(true);
  });

  it('never allows it when the feature is off, for users, errors, emergencies, crisis, red urgency, or no citations', () => {
    expect(canRecommendMedicine(aiMessage(), false)).toBe(false);
    expect(canRecommendMedicine(aiMessage({ sender: 'user' }), true)).toBe(false);
    expect(canRecommendMedicine(aiMessage({ isError: true }), true)).toBe(false);
    expect(canRecommendMedicine(aiMessage({ isEmergency: true }), true)).toBe(false);
    expect(canRecommendMedicine(aiMessage({ crisisDetected: true }), true)).toBe(false);
    expect(canRecommendMedicine(aiMessage({ urgency: 'red' }), true)).toBe(false);
    expect(canRecommendMedicine(aiMessage({ citations: [] }), true)).toBe(false);
  });
});

describe('recommendationToReminderDraft', () => {
  it('prefills name and reference but never invents times', () => {
    const [entry] = mapMedicineRecommendationResponse({ status: 'ok', recommendations: [medicine] }).recommendations;
    const draft = recommendationToReminderDraft(entry!);
    expect(draft.name).toBe('Antasida');
    expect(draft.bpomRef).toBe('EREG10019512600019.05');
    expect(draft.verified).toBe(true);
    expect(draft.times).toEqual([]);
    expect(draft.missing).toEqual(['times']);
  });
});
