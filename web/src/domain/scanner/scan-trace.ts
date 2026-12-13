/** Jejak langkah analisis scan (transparansi), dari backend `analysis_trace`. */
export type ScanTraceStatus = 'ok' | 'skipped' | 'warning';

export interface ScanTraceStep {
  index: number;
  name: string;
  status: ScanTraceStatus;
  detail: string;
}

const MAX_STEPS = 20;
const MAX_DETAIL_CHARS = 160;
const STATUSES: readonly ScanTraceStatus[] = ['ok', 'skipped', 'warning'];

export const SCAN_TRACE_STEP_LABELS: Readonly<Record<string, string>> = {
  validasi_input: 'Validasi input',
  gerbang_kualitas: 'Kualitas foto dan penghapusan metadata',
  konteks_profil: 'Konteks profil',
  klasifikasi_visual: 'Klasifikasi visual',
  gerbang_cakupan: 'Gerbang cakupan lesi',
  aturan_risiko: 'Aturan risiko ABCDE',
  aturan_triase: 'Aturan triase',
  pertolongan_pertama: 'Pertolongan pertama',
  sitasi_rag: 'Sitasi Kemenkes',
  penyimpanan: 'Penyimpanan rekaman',
};

export const SCAN_TRACE_STATUS_LABELS: Readonly<Record<ScanTraceStatus, string>> = {
  ok: 'Selesai',
  skipped: 'Dilewati',
  warning: 'Perlu perhatian',
};

export function parseScanTrace(raw: unknown): ScanTraceStep[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_STEPS)
    .flatMap((item): ScanTraceStep[] => {
      if (typeof item !== 'object' || item === null) return [];
      const row = item as Record<string, unknown>;
      const status = STATUSES.find((s) => s === row.status);
      if (typeof row.name !== 'string' || !status) return [];
      return [{
        index: typeof row.index === 'number' ? row.index : 0,
        name: row.name,
        status,
        detail: typeof row.detail === 'string' ? row.detail.slice(0, MAX_DETAIL_CHARS) : '',
      }];
    });
}
