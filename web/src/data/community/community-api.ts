export interface CommunityMember {
  user_id: string;
  display_name: string;
  bio?: string;
  role: 'patient' | 'doctor_applicant' | 'doctor' | 'admin';
  doctor_status?: string;
  specialty?: string;
  viewer_is_following?: boolean;
}

export interface CommunityPost {
  id: string;
  caption: string;
  anonymous: boolean;
  image_url?: string;
  created_at: string;
  likes_count: number;
  viewer_is_author: boolean;
  author: Pick<CommunityMember, 'display_name' | 'role' | 'specialty' | 'user_id'>;
}

export interface DoctorSlot {
  id: string;
  starts_at: string;
  ends_at: string;
}

export interface Appointment {
  id: string;
  status: 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'completed';
  note: string;
  doctor_id: string;
  patient_id: string;
  doctor_slots?: DoctorSlot;
}

const base = '/api/healty/community';

export async function communityRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${base}${path}`, {
    cache: 'no-store',
    ...init,
    headers: { ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...init?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { detail?: string };
    throw new Error(body.detail || 'Layanan komunitas belum tersedia. Coba lagi nanti.');
  }
  return response.json() as Promise<T>;
}

export function communityJson(method: string, body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}
