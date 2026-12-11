// Logika payload profil medis yang murni kini tinggal di domain/profile; modul ini tetap ada sebagai re-export.
export {
  buildMedicalProfileUpdatePayload,
  hasAnyMedicalProfileField,
  type MedicalProfileDraft,
} from '@/domain/profile/medical-profile-payload';
