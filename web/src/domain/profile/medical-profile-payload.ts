/** Payload PUT /profile/medical. */
export interface MedicalProfileUpdatePayload {
  full_name: string;
  birth_date: string | null;
  gender: 'male' | 'female' | null;
  address: string | null;
  phone: string | null;
  emergency_contact: string | null;
  allergies: string[];
  chronic_conditions: string[];
  regular_medications: string[];
  nik: string | null;
}

/** Isian wizard profil medis sebelum disimpan. */
export interface MedicalProfileDraft {
  fullName: string;
  birthDate: string;
  gender: string;
  phone: string;
  emergencyContact: string;
  address: string;
  allergies: string[];
  chronicConditions: string[];
  regularMedications: string[];
}

/** Ada isian bermakna? Bila tidak, wizard memanggil "skip" alih-alih update. */
export function hasAnyMedicalProfileField(draft: MedicalProfileDraft): boolean {
  return Boolean(
    draft.fullName.trim() ||
      draft.birthDate.trim() ||
      draft.gender ||
      draft.phone.trim() ||
      draft.emergencyContact.trim() ||
      draft.address.trim() ||
      draft.allergies.length ||
      draft.chronicConditions.length ||
      draft.regularMedications.length,
  );
}

/** Payload PUT /profile/medical dari wizard: string kosong → null, gender asing → null. */
export function buildMedicalProfileUpdatePayload(
  draft: MedicalProfileDraft,
  nik: string | null,
): MedicalProfileUpdatePayload {
  return {
    full_name: draft.fullName.trim(),
    birth_date: draft.birthDate.trim() || null,
    gender: draft.gender === 'male' || draft.gender === 'female' ? draft.gender : null,
    address: draft.address.trim() || null,
    phone: draft.phone.trim() || null,
    emergency_contact: draft.emergencyContact.trim() || null,
    allergies: draft.allergies,
    chronic_conditions: draft.chronicConditions,
    regular_medications: draft.regularMedications,
    nik,
  };
}
