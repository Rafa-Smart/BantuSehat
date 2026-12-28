import type { BpomMedicine, DrugClassification } from '@/domain/entities/radar';

/**
 * Baris katalog awal (tanpa kata kunci): nama generik, golongan, dan fungsi umum obat tanpa nomor izin edar.
 * Hanya dipakai bila pencarian kosong; hasil pencarian per nama tetap lewat `mapTrustedMedicine` (wajib NIE BPOM).
 * Port 1:1 `mobile/lib/data/mappers/general_medicine_mapper.dart`.
 */
const CLASSIFICATION: Record<string, DrugClassification> = {
  bebas: 'bebas',
  'bebas terbatas': 'bebasTerbatas',
  keras: 'keras',
};

export function mapGeneralMedicine(value: unknown): BpomMedicine | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const name = row.generic_name;
  const classValue = row.drug_class;
  const requiresPrescription = row.is_prescription_required;
  const indication = row.indication;
  if (
    typeof name !== 'string' || !name.trim() ||
    typeof classValue !== 'string' ||
    typeof requiresPrescription !== 'boolean' ||
    typeof indication !== 'string' || !indication.trim() ||
    (typeof row.bpom_registration_number === 'string' && row.bpom_registration_number.trim())
  ) {
    return null;
  }
  const drugClass = CLASSIFICATION[classValue.trim().toLowerCase()];
  if (!drugClass || (drugClass === 'keras') !== requiresPrescription) return null;

  return {
    id: null,
    genericName: name.trim(),
    brandNames: [],
    drugClass,
    indication: indication.trim(),
    standardDosage: '',
    warnings: null,
    canPurchaseOnline: false,
    onlineSearchQuery: null,
    isPrescriptionRequired: requiresPrescription,
    regulatoryNotice: null,
    k24klikUrl: null,
    goapotikUrl: null,
    bpomRegistrationNumber: null,
    sourceUrl: null,
    verifiedAt: null,
    registrationExpiresAt: null,
  };
}
