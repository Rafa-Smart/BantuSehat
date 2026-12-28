import type { PatientScanSummary } from '@/domain/scanner/patient-summary';
import { formatSoapExamLines } from '@/domain/soap/soap-exam-text';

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
  allergies?: string[];
  chronicConditions?: string[];
  regularMedications?: string[];
  /** Asal catatan: interview | detection | scan | mixed | manual. Kosong untuk catatan lama. */
  sourceKind?: string;
  /** Tanya-jawab wawancara agar dokter melihat apa yang sudah ditanyakan. */
  qa?: SoapQaItem[];
  /** True bila keluhan belum diisi pasien (opsional untuk deteksi dini/pindai). */
  complaintPending?: boolean;
}

export interface SoapQaItem {
  question: string;
  answer: string;
}

export interface SoapExamMetric {
  label: string;
  value: string;
}

export interface SoapLabRow {
  name: string;
  value: string;
  unit: string;
  ref: string;
  statusLabel: string;
  /** normal | perhatian | segera | info */
  level: string;
}

/** Satu hasil pemeriksaan terstruktur (satu tes/pindai). */
export interface SoapExamEntry {
  title: string;
  sourceType?: string;
  capturedAt?: string;
  /** normal | perhatian | segera | info */
  status?: string;
  lines: string[];
  metrics: SoapExamMetric[];
  /** Rincian butir tes (butir, jawaban pasien, hasil) agar dokter tahu asal angka. */
  answerSheet?: SoapAnswerSection[];
  /** Penjelasan awam hasil scan kulit/luka (disusun dari data tersimpan). */
  plain?: PatientScanSummary;
  /** Tabel hasil lab per parameter (untuk entri hasil laboratorium). */
  labRows?: SoapLabRow[];
  /** Foto scan (tautan sementara bertanda tangan) agar dokter dapat memvalidasi. */
  imageUrl?: string;
}

export interface SoapAnswerSection {
  title: string;
  columns: string[];
  rows: string[][];
}

export interface SoapOverviewItem {
  title: string;
  level: string;
  text: string;
}

export interface SoapObjective {
  labFindings: string[];
  skinFindings: string[];
  woundFindings: string[];
  summary: string;
  structured?: SoapExamEntry[];
  /** Ringkasan jelas per pemeriksaan (disusun server saat catatan dibuka). */
  overview?: SoapOverviewItem[];
  /** Alasan bagian ini kosong (wawancara AI). */
  omittedReason?: string;
  notes?: string;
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
  /** Masa tayang foto scan: -1 tanpa batas, 0 tanpa foto, N jam sejak QR dibuat. */
  photo_hours?: number;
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
  avatarUrl?: string | null;
  updatedAt: string | null;
}

export interface SoapSourcesPayload {
  consultation_id?: string;
  screening_record_id?: string;
  measurement_record_ids?: string[];
  lab_record_ids?: string[];
  skin_record_ids?: string[];
  wound_record_ids?: string[];
  manual_note?: string;
}

export interface EvidenceItem {
  sourceType: string;
  sourceId: string;
  capturedAt: string;
  title: string;
  facts: Record<string, unknown>;
  quality: 'complete' | 'partial';
  missing: string[];
}

export interface SoapEvidencePreview {
  profile: {
    age: number | null;
    gender: string | null;
    allergies: string[];
    chronic_conditions: string[];
    regular_medications: string[];
  };
  items: EvidenceItem[];
  completeness: string[];
}

export interface SoapEntrySourceMeta {
  source_type: string;
  source_id: string;
  title: string;
  captured_at?: string;
  quality?: string;
}

export interface SoapEntry {
  entryId: string;
  createdAt: string;
  sources: SoapEntrySourceMeta[];
  subjectiveNarrative: string;
  objectiveNarrative: string;
  assessmentNarrative: string;
  planNarrative: string;
  evidenceRefs: string[];
  aiStatus: string;
  completenessWarnings: string[];
  /** Rangkuman awam yang disusun sistem dari sumber yang disimpan (bukan AI). */
  plainSummary?: string;
  /** Dasar penyusunan: dari sumber mana tiap isi catatan berasal. */
  basis?: SoapEntryBasis[];
}

export interface SoapEntryBasis {
  label: string;
  title: string;
  reason: string;
  taken: string[];
  affects: string[];
  limits: string[];
}

export interface SoapHistorySummary {
  recordId: string;
  recordNumber: string;
  createdAt: string;
  consultationId?: string | null;
  chiefComplaint: string;
  clinicalSummary: string;
  version: number;
  entriesCount: number;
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
  entries?: SoapEntry[];
  unifiedSummary?: string;
  version?: number;
  regularMedications?: string[];
  aiStatus?: string;
  /** Bagian yang pernah diedit pasien: subjective | objective | assessment | plan. */
  editedSections?: string[];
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
    ...formatSoapExamLines(record.objective.structured),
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
    record.regularMedications && record.regularMedications.length > 0
      ? `- Obat Rutin Profil: ${record.regularMedications.join(', ')}`
      : '',
    record.unifiedSummary ? `\nRINGKASAN TERPADU (v${record.version ?? 1}):\n${record.unifiedSummary}` : '',
    ...(record.entries && record.entries.length > 0
      ? [
          `\nLINIMASA ENTRI KLINIS (${record.entries.length} entri):`,
          ...record.entries.map(
            (e, idx) =>
              `--- Entri #${idx + 1} (${formatSoapDateIndonesian(e.createdAt)}, status: ${e.aiStatus}) ---\n` +
              `S: ${e.subjectiveNarrative}\nO: ${e.objectiveNarrative}\nA: ${e.assessmentNarrative}\nP: ${e.planNarrative}`,
          ),
        ]
      : []),
    `----------------------------------------`,
    `INTEGRITAS DATA:`,
    `- Hash SHA-256: ${record.digitalSignatureSha256}`,
    `- Verifikasi Daring: ${record.verificationQrUrl || 'Belum tersedia'}`,
    `- Catatan Hukum: ${record.legalDisclaimer}`,
  ];

  return parts.filter(Boolean).join('\n');
}
