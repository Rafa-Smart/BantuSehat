export interface PatientProfile {
  fullName: string;
  maskedNik: string;
  gender: string;
  ageYears?: number | null;
}

export interface SoapSubjective {
  chiefComplaint: string;
  durationDays?: number | null;
  painScale?: number | null;
  consultationSummary?: string | null;
}

export interface SoapObjective {
  labFindings: string[];
  skinFindings: string[];
  woundFindings: string[];
  summary: string;
}

export interface SoapAssessment {
  primaryDiagnoses: string[];
  icd10Codes: string[];
  clinicalImpression: string;
}

export interface SoapPlan {
  referralRecommendation: string;
  nearestReferralFacility?: string | null;
  suggestedMedications: string[];
  firstAidAction: string;
}

export interface SoapShareOptions {
  include_address: boolean;
  include_phone: boolean;
  include_emergency_contact: boolean;
  include_nik: boolean;
}

export interface LatestMedicalProfile {
  fullName: string | null;
  ageYears: number | null;
  gender: string | null;
  allergies: string[];
  chronicConditions: string[];
  regularMedications: string[];
  address: string | null;
  phone: string | null;
  emergencyContact: string | null;
  nik: string | null;
  updatedAt: string | null;
}

export interface SoapRecord {
  recordId: string;
  recordNumber: string;
  createdAt: string;
  patient: PatientProfile;
  subjective: SoapSubjective;
  objective: SoapObjective;
  assessment: SoapAssessment;
  plan: SoapPlan;
  digitalSignatureSha256: string;
  verificationQrUrl: string;
  legalDisclaimer: string;
  latestMedicalProfile?: LatestMedicalProfile | null;
  shareOptions?: SoapShareOptions | null;
}

export interface ExportedDocument {
  recordId: string;
  content: string;
  mimeType: string;
  filename: string;
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatSoapDateIndonesian(value: string): string {
  if (!value || typeof value !== 'string') {
    return 'Waktu pembuatan belum dapat ditampilkan.';
  }
  const date = new Date(value);
  if (isNaN(date.getTime())) {
    return 'Waktu pembuatan belum dapat ditampilkan.';
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = INDONESIAN_MONTHS[date.getMonth()] ?? '';
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} • ${hours}:${minutes}`;
}

export function isSha256Valid(hash: string): boolean {
  if (!hash || typeof hash !== 'string') return false;
  return /^[a-fA-F0-9]{64}$/.test(hash.trim());
}

export function formatPainScaleLabel(scale?: number | null): { text: string; color: string } {
  if (typeof scale !== 'number' || isNaN(scale)) {
    return { text: 'Tidak tercatat', color: 'slate' };
  }
  if (scale === 0) return { text: '0/10 — Tidak Nyeri', color: 'slate' };
  if (scale <= 3) return { text: `${scale}/10 — Nyeri Ringan`, color: 'emerald' };
  if (scale <= 6) return { text: `${scale}/10 — Nyeri Sedang`, color: 'amber' };
  if (scale <= 9) return { text: `${scale}/10 — Nyeri Berat`, color: 'orange' };
  return { text: '10/10 — Nyeri Sangat Berat', color: 'rose' };
}

export function formatSoapFullText(record: SoapRecord): string {
  const parts: string[] = [
    `REKAM MEDIS ELEKTRONIK (RME) — FORMAT S-O-A-P`,
    `Nomor RME: ${record.recordNumber}`,
    `Waktu Penerbitan: ${formatSoapDateIndonesian(record.createdAt)}`,
    `Standar: Permenkes No. 24/2022 & UU PDP No. 27/2022`,
    `----------------------------------------`,
    `IDENTITAS PASIEN:`,
    `- Nama: ${record.patient.fullName}`,
    `- NIK: ${record.patient.maskedNik}`,
    `- Jenis Kelamin: ${record.patient.gender}`,
    `- Usia: ${record.patient.ageYears != null ? `${record.patient.ageYears} tahun` : 'Belum tercatat'}`,
    ``,
    `[S] SUBJECTIVE (Keluhan Pasien):`,
    `- Keluhan Utama: ${record.subjective.chiefComplaint}`,
    `- Durasi: ${record.subjective.durationDays != null ? `${record.subjective.durationDays} hari` : 'Belum tercatat'}`,
    `- Skala Nyeri: ${record.subjective.painScale != null ? `${record.subjective.painScale}/10` : 'Belum tercatat'}`,
    record.subjective.consultationSummary ? `- Ringkasan Anamnesis: ${record.subjective.consultationSummary}` : '',
    ``,
    `[O] OBJECTIVE (Hasil Pemeriksaan & Skrining):`,
    record.objective.labFindings.length > 0 ? `- LabScan: ${record.objective.labFindings.join('; ')}` : '',
    record.objective.skinFindings.length > 0 ? `- DermaScan: ${record.objective.skinFindings.join('; ')}` : '',
    record.objective.woundFindings.length > 0 ? `- WoundScan: ${record.objective.woundFindings.join('; ')}` : '',
    record.objective.summary ? `- Pemeriksaan Fisik: ${record.objective.summary}` : '',
    ``,
    `[A] ASSESSMENT (Penilaian Klinis):`,
    `- Dugaan Klinis: ${record.assessment.primaryDiagnoses.join(', ') || 'Belum ada dugaan primer'}`,
    record.assessment.icd10Codes.length > 0 ? `- Kode ICD-10: ${record.assessment.icd10Codes.join(', ')}` : '',
    record.assessment.clinicalImpression ? `- Impresi Klinis: ${record.assessment.clinicalImpression}` : '',
    ``,
    `[P] PLAN (Rencana & Tindak Lanjut):`,
    `- Rujukan: ${record.plan.referralRecommendation}`,
    record.plan.nearestReferralFacility ? `- Fasilitas Rujukan: ${record.plan.nearestReferralFacility}` : '',
    record.plan.suggestedMedications.length > 0 ? `- Saran Terapi Simtomatik: ${record.plan.suggestedMedications.join(', ')}` : '',
    record.plan.firstAidAction ? `- Tindakan Pertama / Perawatan: ${record.plan.firstAidAction}` : '',
    `----------------------------------------`,
    `INTEGRITAS DATA:`,
    `- Hash SHA-256: ${record.digitalSignatureSha256}`,
    `- Verifikasi Daring: ${record.verificationQrUrl || 'Belum tersedia'}`,
    `- Catatan Hukum: ${record.legalDisclaimer}`,
  ];

  return parts.filter(Boolean).join('\n');
}
