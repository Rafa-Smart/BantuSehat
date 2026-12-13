import type { LabScanResult, SkinScanResult, WoundScanResult } from '@/domain/entities/scanner';

export interface ScanChatHandoff {
  prompt: string;
  referralSource: string;
  createdAt: number;
}

const yesNo = (value: boolean) => value ? 'ya' : 'tidak';

export function buildSkinChatHandoff(result: SkinScanResult): Omit<ScanChatHandoff, 'createdAt'> {
  const visualFindings = [
    result.abcde.asymmetry ? 'asimetri' : null,
    result.abcde.borderIrregularity ? 'tepi tidak beraturan' : null,
    result.abcde.colorVariegation ? 'variasi warna' : null,
    result.abcde.evolving === true ? 'dilaporkan berubah' : null,
  ].filter(Boolean).join(', ') || 'tidak ada temuan ABCDE positif yang tercatat';
  return {
    referralSource: 'Rujukan Foto DermaScan (Kulit)',
    prompt: [
      'Saya ingin mendiskusikan hasil DermaScan berikut. Tolong jelaskan artinya, keterbatasannya, tanda bahaya, dan langkah aman berikutnya tanpa menganggap hasil ini sebagai diagnosis.',
      `Hasil skrining visual: ${result.label}`,
      `Kategori risiko aplikasi: ${result.riskCategory}`,
      `Deskripsi yang tampak pada foto: ${result.visualDescription}`,
      `Temuan visual tercatat: ${visualFindings}`,
      `Rekomendasi hasil: ${result.recommendation}`,
      `ID pemeriksaan: ${result.recordId}`,
    ].join('\n'),
  };
}

export function buildWoundChatHandoff(result: WoundScanResult): Omit<ScanChatHandoff, 'createdAt'> {
  return {
    referralSource: 'Rujukan Foto WoundScan (Luka)',
    prompt: [
      'Saya ingin mendiskusikan hasil WoundScan berikut. Tolong jelaskan pertolongan pertama, tanda bahaya, dan kapan saya perlu diperiksa langsung. Jangan anggap hasil foto ini sebagai diagnosis.',
      `Pola luka: ${result.label}`,
      `Tingkat triase aplikasi: ${result.emergencyLevel}`,
      `Tanda yang dapat sesuai infeksi: ${yesNo(result.isInfected)}`,
      `Perlu penilaian riwayat tetanus: ${yesNo(result.tetanusRisk)}`,
      `Rekomendasi hasil: ${result.recommendation}`,
      `ID pemeriksaan: ${result.recordId}`,
    ].join('\n'),
  };
}

export function buildLabChatHandoff(result: LabScanResult): Omit<ScanChatHandoff, 'createdAt'> {
  const abnormal = result.biomarkers
    .filter((item) => item.status !== 'normal')
    .map((item) => `${item.testName}: ${item.value} ${item.unit} (${item.status})`);
  return {
    referralSource: 'Rujukan Hasil LabScan',
    prompt: [
      'Saya ingin mendiskusikan hasil LabScan berikut. Tolong jelaskan maknanya, keterbatasan pembacaan dokumen, dan langkah aman berikutnya.',
      `Ringkasan: ${result.summary}`,
      abnormal.length ? `Nilai yang ditandai:\n- ${abnormal.join('\n- ')}` : 'Tidak ada nilai di luar rentang yang ditandai aplikasi.',
      result.recordId ? `ID pemeriksaan: ${result.recordId}` : '',
    ].filter(Boolean).join('\n'),
  };
}

export interface EarlyDetectionHandoffInput {
  readonly instrumentLabel: string;
  readonly summary: string;
  readonly status?: string;
  readonly reliability?: string;
  readonly measurementId?: string | null;
}

export function buildEarlyDetectionChatHandoff(
  input: EarlyDetectionHandoffInput,
): Omit<ScanChatHandoff, 'createdAt'> {
  return {
    referralSource: `Rujukan Deteksi Dini · ${input.instrumentLabel}`,
    prompt: [
      `Saya ingin mendiskusikan hasil Deteksi Dini (${input.instrumentLabel}) berikut. Tolong jelaskan maknanya, keterbatasan skrining layar/sensor ini, tanda bahaya, dan langkah tindak lanjut aman tanpa menganggapnya sebagai diagnosis pasti.`,
      `Ringkasan hasil: ${input.summary}`,
      input.status ? `Status indikatif: ${input.status}` : '',
      input.reliability ? `Konsistensi sesi: ${input.reliability}` : '',
      input.measurementId ? `ID pengukuran: ${input.measurementId}` : '',
    ].filter(Boolean).join('\n'),
  };
}
