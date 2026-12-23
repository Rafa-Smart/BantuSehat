import type {
  MedicineRecommendationResult,
  MedicineRecommendationStatus,
  RecommendedMedicine,
  RecommendedProduct,
} from '../entities/medicine-recommendation';
import type { ChatReminderDraft } from '../entities/chat';

const STATUSES: readonly MedicineRecommendationStatus[] = ['ok', 'blocked', 'no_evidence', 'catalog_unavailable'];
const BPOM_PRODUCT_PREFIX = 'https://cekbpom.pom.go.id/produk/';
const BPOM_REF_PATTERN = /^EREG[A-Za-z0-9]{1,36}\.\d{1,3}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function isHttpsUrl(value: string | null): value is string {
  return value !== null && value.startsWith('https://');
}

/** Produk hanya diterima bila referensinya dan tautannya resmi BPOM; selain itu dibuang. */
function mapProduct(raw: unknown): RecommendedProduct | null {
  if (!isRecord(raw)) return null;
  const bpomRef = text(raw.bpom_ref);
  const name = text(raw.name);
  const sourceUrl = text(raw.source_url);
  if (!bpomRef || !name || !sourceUrl) return null;
  if (!BPOM_REF_PATTERN.test(bpomRef) || !sourceUrl.startsWith(BPOM_PRODUCT_PREFIX)) return null;
  return {
    bpomRef,
    name,
    sourceUrl,
    registrationExpiresAt: text(raw.registration_expires_at),
  };
}

function mapMedicine(raw: unknown): RecommendedMedicine | null {
  if (!isRecord(raw)) return null;
  const ingredient = text(raw.ingredient);
  const matchedName = text(raw.matched_name);
  const rationale = text(raw.rationale);
  const evidenceQuote = text(raw.evidence_quote);
  const evidenceSourceTitle = text(raw.evidence_source_title);
  const evidenceSourceUrl = text(raw.evidence_source_url);
  if (!ingredient || !matchedName || !rationale || !evidenceQuote || !evidenceSourceTitle) return null;
  if (!isHttpsUrl(evidenceSourceUrl) || typeof raw.requires_prescription !== 'boolean') return null;
  const products = Array.isArray(raw.products)
    ? raw.products.map(mapProduct).filter((p): p is RecommendedProduct => p !== null)
    : [];
  if (products.length === 0) return null;
  return {
    ingredient,
    matchedName,
    requiresPrescription: raw.requires_prescription,
    rationale,
    evidenceQuote,
    evidenceSourceTitle,
    evidenceSourceUrl,
    products,
  };
}

/** Memetakan respons API; bentuk yang tidak dikenal menjadi galat, bukan tebakan. */
export function mapMedicineRecommendationResponse(raw: unknown): MedicineRecommendationResult {
  if (!isRecord(raw) || !STATUSES.includes(raw.status as MedicineRecommendationStatus)) {
    throw new Error('Respons rekomendasi obat tidak valid.');
  }
  const list = Array.isArray(raw.recommendations) ? raw.recommendations : [];
  return {
    status: raw.status as MedicineRecommendationStatus,
    recommendations: list.map(mapMedicine).filter((m): m is RecommendedMedicine => m !== null),
  };
}

/** Draf pengingat dari rekomendasi: nama dan referensi BPOM saja; jam wajib dipilih pengguna di popup. */
export function recommendationToReminderDraft(medicine: RecommendedMedicine): ChatReminderDraft {
  const product = medicine.products[0];
  return {
    name: medicine.matchedName,
    matchedName: medicine.matchedName,
    bpomRef: product?.bpomRef,
    times: [],
    missing: ['times'],
    verified: Boolean(product),
  };
}
