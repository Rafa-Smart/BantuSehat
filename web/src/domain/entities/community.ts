// Bentuk data komunitas yang dipakai logika murni (dipindah apa adanya dari data/community/api).
export interface CommunityMember {
  user_id: string;
  username?: string;
  display_name: string;
  bio?: string;
  role: 'patient' | 'doctor_applicant' | 'doctor' | 'admin';
  doctor_status?: string;
  specialty?: string;
  /** Hanya untuk pemilik akun dan admin: jenis profesi dan nama lengkap sesuai dokumen STR/SIP. */
  profession_type?: 'tenaga_medis' | 'tenaga_kesehatan';
  legal_name?: string;
  verification_note?: string;
  has_proof?: boolean;
  viewer_is_following?: boolean;
  viewer_is_self?: boolean;
  /** Profil: apakah penonton boleh mengirim DM (dokter hanya lewat janji konsultasi). */
  chat_allowed?: boolean;
  /** Direktori dokter: mulai slot terbuka terdekat, null bila belum ada jadwal. */
  next_slot_at?: string | null;
  /** URL foto profil publik; null/tidak ada berarti pakai inisial nama. */
  avatar_url?: string | null;
  /** Hanya pada profil lengkap (/me, /members/{id}): jumlah pengikut dan yang diikuti. */
  followers_count?: number;
  following_count?: number;
}

export interface CommunityComment {
  id: string;
  post_id?: string;
  parent_id?: string | null;
  depth?: number;
  body: string;
  created_at: string;
  edited_at?: string | null;
  deleted_at?: string | null;
  likes_count?: number;
  viewer_liked?: boolean;
  viewer_is_author?: boolean;
  author: { user_id?: string; display_name: string; role?: string; avatar_url?: string | null };
}

export interface CommentNode extends CommunityComment {
  replies: CommentNode[];
}

export type SlotKind = 'video' | 'in_person';

export interface DoctorSlot {
  id: string;
  starts_at: string;
  ends_at: string;
  kind?: SlotKind;
  location?: string;
  /** Hanya terisi pada jadwal milik dokter sendiri. */
  appointment_id?: string | null;
  booking_status?: 'requested' | 'confirmed' | null;
}

export interface Appointment {
  id: string;
  slot_id?: string;
  status: 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'completed' | 'no_show';
  note: string;
  doctor_note?: string;
  /** Dokter memilih membagikan catatan; bila false pasien tidak menerima isi catatan. */
  doctor_note_shared?: boolean;
  doctor_note_shared_at?: string | null;
  /** Waktu pasien menyimpan hasil konsultasi; null bila belum disimpan. */
  patient_note_saved_at?: string | null;
  doctor_id: string;
  patient_id: string;
  patient_name?: string;
  doctor_name?: string;
  doctor_specialty?: string;
  daily_room_name?: string | null;
  server_now?: string;
  doctor_slots?: DoctorSlot;
}
