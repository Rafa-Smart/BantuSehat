import type { BpomMedicine, DrugClassification } from '@/domain/entities/radar';

/**
 * Hanya baris katalog dengan provenance produk BPOM yang masih berlaku dan klasifikasi
 * resep yang konsisten yang ditampilkan; baris lain disembunyikan (null).
 * Port 1:1 `mobile/lib/data/mappers/trusted_medicine_mapper.dart` (kontrak `trusted_medicine`).
 */
const MAX_VERIFICATION_AGE_MS = 90 * 24 * 60 * 60 * 1000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export const BPOM_REGISTRATION_ONLY_WARNING =
  'Data BPOM hanya memverifikasi registrasi produk. Tanyakan indikasi, dosis, dan keamanan kepada apoteker atau dokter.';

const CLASSIFICATION: Record<string, DrugClassification> = {
  bebas: 'bebas',
  'obat bebas': 'bebas',
  'bebas terbatas': 'bebasTerbatas',
  'obat bebas terbatas': 'bebasTerbatas',
  keras: 'keras',
  'obat keras': 'keras',
  'resep dokter': 'keras',
};

const trimmedText = (value: unknown): string | null =>
  value === null || value === undefined ? null : String(value).trim();

function isOfficialProductUrl(sourceUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(sourceUrl);
  } catch {
    return false;
  }
  return (
    url.protocol === 'https:' &&
    url.hostname === 'cekbpom.pom.go.id' &&
    !url.username &&
    !url.password &&
    (url.port === '' || url.port === '443') &&
    url.pathname.split('/').some(Boolean)
  );
}

function registrationStillValid(expiresRaw: string, now: Date): boolean {
  const expires = new Date(`${expiresRaw}T00:00:00Z`);
  if (Number.isNaN(expires.getTime()) || expires.toISOString().slice(0, 10) !== expiresRaw) return false;
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return expires.getTime() > todayUtc;
}

export function mapTrustedMedicine(value: unknown, now: Date = new Date()): BpomMedicine | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const name = row.generic_name;
  const drugClassValue = row.drug_class;
  const requiresPrescription = row.is_prescription_required;
  const canPurchaseOnline = row.can_purchase_online;
  const registration = trimmedText(row.bpom_registration_number);
  const sourceUrl = trimmedText(row.source_url);
  const verifiedAtRaw = row.verified_at === null || row.verified_at === undefined ? null : String(row.verified_at);
  const expiresRaw =
    row.registration_expires_at === null || row.registration_expires_at === undefined
      ? null
      : String(row.registration_expires_at);

  if (
    typeof name !== 'string' || !name.trim() ||
    typeof drugClassValue !== 'string' ||
    typeof requiresPrescription !== 'boolean' ||
    typeof canPurchaseOnline !== 'boolean' ||
    !registration || sourceUrl === null || verifiedAtRaw === null ||
    expiresRaw === null || !DATE_ONLY.test(expiresRaw)
  ) {
    return null;
  }

  const drugClass = CLASSIFICATION[drugClassValue.trim().toLowerCase()];
  if (!drugClass || (drugClass === 'keras') !== requiresPrescription || (requiresPrescription && canPurchaseOnline)) {
    return null;
  }

  const verifiedAt = new Date(verifiedAtRaw);
  if (Number.isNaN(verifiedAt.getTime())) return null;
  const age = now.getTime() - verifiedAt.getTime();
  if (!isOfficialProductUrl(sourceUrl) || age < 0 || age > MAX_VERIFICATION_AGE_MS || !registrationStillValid(expiresRaw, now)) {
    return null;
  }

  const brands = row.brand_names;
  if (!Array.isArray(brands) || brands.some((b) => typeof b !== 'string')) return null;
  const id = row.id;
  if (id !== null && id !== undefined && typeof id !== 'number') return null;

  return {
    id: typeof id === 'number' ? Math.trunc(id) : null,
    genericName: name.trim(),
    brandNames: [...(brands as string[])],
    drugClass,
    // Registri produk BPOM membuktikan izin edar, bukan indikasi, dosis, atau kecocokan pasien.
    indication: '',
    standardDosage: '',
    warnings: BPOM_REGISTRATION_ONLY_WARNING,
    // Provenance pembelian daring per penyedia belum diverifikasi.
    canPurchaseOnline: false,
    onlineSearchQuery: null,
    isPrescriptionRequired: requiresPrescription,
    regulatoryNotice: null,
    k24klikUrl: null,
    goapotikUrl: null,
    bpomRegistrationNumber: registration,
    sourceUrl,
    verifiedAt: verifiedAt.toISOString(),
    registrationExpiresAt: expiresRaw,
  };
}
