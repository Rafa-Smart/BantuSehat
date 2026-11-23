export interface LabFindingItem {
  parameter: string;
  value: string;
  unit: string;
  referenceRange: string;
  isAbnormal: boolean;
}

export interface ClinicalVitals {
  bloodPressure?: string;
  heartRate?: number;
  temperature?: number;
  oxygenSaturation?: number;
}

export interface Icd10Suggestion {
  code: string;
  name: string;
}

export interface ScreeningRuleItem {
  ruleId: string;
  description: string;
  scoreImpact?: number;
}

export interface ScreeningResultBundle {
  moduleId: string;
  moduleTitle: string;
  riskLevel: 'low' | 'medium' | 'high' | 'emergency' | string;
  score?: number;
  title?: string;
  summary?: string;
  triggeredRules?: ScreeningRuleItem[];
  redFlags?: string[];
  answers?: Record<string, unknown>;
}

export interface ClinicalQuickSheetBundle {
  patientInitials: string;
  ageYears?: number | null;
  gender?: string | null;
  subjective?: string;
  chiefComplaint?: string;
  durationDays?: number | null;
  allergies?: string[];
  vitals?: ClinicalVitals;
  labResults?: LabFindingItem[];
  skinFindings?: string[];
  woundFindings?: string[];
  assessmentImpression?: string;
  icd10Suggestions?: Icd10Suggestion[];
  planRecommendations?: string[];
  rawSummary?: string;
  screeningResult?: ScreeningResultBundle;
}

export interface PrescriptionItem {
  medicineName: string;
  dosage: string;
  frequency: string;
  scheduledTimes: string[];
  durationDays: number;
  notes?: string;
}

export interface HandshakeClaimResult {
  handshakeId: string;
  sessionToken: string;
  soapBundle: ClinicalQuickSheetBundle;
  expiresAt: string;
}

export interface HandshakeCompleteResult {
  handshakeId: string;
  status: string;
  completedAt: string;
}

export function formatSimpusSoapSummary(bundle: ClinicalQuickSheetBundle): string {
  const lines: string[] = [];
  lines.push('=== REKAM MEDIS ELEKTRONIK SOAP (PERMENKES NO. 24/2022) ===');
  lines.push(`Pasien: ${bundle.patientInitials || 'Tn./Ny.'}`);
  if (bundle.gender || bundle.ageYears) {
    const details = [bundle.gender, bundle.ageYears ? `${bundle.ageYears} thn` : null].filter(Boolean).join(', ');
    lines.push(`Keterangan: ${details}`);
  }
  lines.push('');

  lines.push('[S - SUBJECTIVE]');
  lines.push(`Keluhan Utama: ${bundle.chiefComplaint || bundle.subjective || 'Tidak ada keluhan tertulis'}`);
  if (bundle.durationDays) {
    lines.push(`Onset / Durasi: ${bundle.durationDays} hari`);
  }
  if (bundle.allergies && bundle.allergies.length > 0) {
    lines.push(`Riwayat Alergi: ${bundle.allergies.join(', ')}`);
  } else {
    lines.push('Riwayat Alergi: Disangkal / Tidak ada');
  }
  lines.push('');

  lines.push('[O - OBJECTIVE]');
  if (bundle.vitals) {
    const v = bundle.vitals;
    const vList: string[] = [];
    if (v.bloodPressure) vList.push(`TD: ${v.bloodPressure} mmHg`);
    if (v.heartRate) vList.push(`Nadi: ${v.heartRate} bpm`);
    if (v.temperature) vList.push(`Suhu: ${v.temperature} °C`);
    if (v.oxygenSaturation) vList.push(`SpO2: ${v.oxygenSaturation}%`);
    lines.push(`Tanda Vital: ${vList.length > 0 ? vList.join(' | ') : 'Dalam batas normal'}`);
  }
  if (bundle.labResults && bundle.labResults.length > 0) {
    lines.push('Hasil Laboratorium:');
    for (const lab of bundle.labResults) {
      const flag = lab.isAbnormal ? ' [ABNORMAL]' : '';
      lines.push(`  * ${lab.parameter}: ${lab.value} ${lab.unit} (Rujukan: ${lab.referenceRange})${flag}`);
    }
  }
  if (bundle.skinFindings && bundle.skinFindings.length > 0) {
    lines.push(`Temuan Kulit: ${bundle.skinFindings.join('; ')}`);
  }
  if (bundle.woundFindings && bundle.woundFindings.length > 0) {
    lines.push(`Temuan Luka: ${bundle.woundFindings.join('; ')}`);
  }
  lines.push('');

  lines.push('[A - ASSESSMENT]');
  lines.push(`Kesan Klinis: ${bundle.assessmentImpression || 'Dalam evaluasi nakes'}`);
  if (bundle.icd10Suggestions && bundle.icd10Suggestions.length > 0) {
    lines.push('Kode ICD-10 Usulan:');
    for (const icd of bundle.icd10Suggestions) {
      lines.push(`  - ${icd.code}: ${icd.name}`);
    }
  }
  lines.push('');

  lines.push('[P - PLAN]');
  if (bundle.planRecommendations && bundle.planRecommendations.length > 0) {
    for (const plan of bundle.planRecommendations) {
      lines.push(`- ${plan}`);
    }
  } else {
    lines.push('- Evaluasi klinis dokter & edukasi kepatuhan terapi');
  }

  if (bundle.screeningResult) {
    const s = bundle.screeningResult;
    lines.push('');
    lines.push('[SKRINING TERPADU]');
    lines.push(`Modul: ${s.moduleTitle} (Risiko: ${s.riskLevel.toUpperCase()}${s.score !== undefined ? `, Skor: ${s.score}` : ''})`);
    if (s.title) lines.push(`Kategori: ${s.title}`);
    if (s.summary) lines.push(`Ringkasan: ${s.summary}`);
    if (s.redFlags && s.redFlags.length > 0) {
      lines.push(`Tanda Bahaya: ${s.redFlags.join(', ')}`);
    }
    if (s.triggeredRules && s.triggeredRules.length > 0) {
      lines.push('Faktor Terpicu:');
      for (const r of s.triggeredRules) {
        lines.push(`  * ${r.description}${r.scoreImpact ? ` (+${r.scoreImpact})` : ''}`);
      }
    }
  }

  return lines.join('\n');
}
