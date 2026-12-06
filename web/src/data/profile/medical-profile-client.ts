import { CSRF_HEADER } from '@/core/security/csrf';

export interface MedicalProfileData {
  user_id: string;
  full_name: string;
  birth_date: string | null;
  age_years: number | null;
  gender: 'male' | 'female' | null;
  address: string | null;
  phone: string | null;
  emergency_contact: string | null;
  allergies: string[];
  chronic_conditions: string[];
  regular_medications: string[];
  nik: string | null;
  nik_masked: string | null;
  needs_onboarding: boolean;
  medical_profile_updated_at: string | null;
  medical_profile_prompted_at: string | null;
}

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

const BASE = '/api/healty/profile/medical';

async function checked<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(body.detail || 'Permintaan profil medis gagal.');
  }
  return res.json() as Promise<T>;
}

export async function getMedicalProfile(): Promise<MedicalProfileData> {
  return checked<MedicalProfileData>(await fetch(BASE, { cache: 'no-store' }));
}

export async function updateMedicalProfile(
  payload: MedicalProfileUpdatePayload,
): Promise<MedicalProfileData> {
  return checked<MedicalProfileData>(
    await fetch(BASE, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify(payload),
    }),
  );
}

export async function skipMedicalProfileOnboarding(): Promise<MedicalProfileData> {
  return checked<MedicalProfileData>(
    await fetch(`${BASE}/skip`, {
      method: 'POST',
      headers: { [CSRF_HEADER]: '1' },
    }),
  );
}

export type MedicalSuggestionKind = 'allergy' | 'condition' | 'medication';

export async function suggestMedicalTerms(
  kind: MedicalSuggestionKind,
  query = '',
  limit = 12,
): Promise<string[]> {
  const params = new URLSearchParams({
    kind,
    q: query,
    limit: String(limit),
  });
  const res = await fetch(`/api/healty/profile/suggestions?${params.toString()}`, {
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({ items: [] }))) as { items?: string[] };
  return Array.isArray(data.items) ? data.items : [];
}
