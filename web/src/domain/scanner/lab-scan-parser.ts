import { type BiomarkerStatus, type LabBiomarker, type LabScanResult } from '@/domain/entities/scanner';
import { mapClinicalCitation } from '@/domain/chat/chat-mappers';
import { isRecord } from '@/domain/scanner/scanner-parse-guards';

export function parseLabScanResponse(res: unknown): LabScanResult {
  if (!isRecord(res)) {
    throw new Error('Respons LabScan tidak valid atau kosong.');
  }

  const rawBiomarkers = res.items;
  const totalTests = res.total_tests;
  const abnormalCount = res.abnormal_count;
  const panicCount = res.panic_count;
  const hasPanicValues = res.has_panic_alert;
  const summary = res.clinical_summary;
  const rawRecordIds = res.record_ids;

  if (
    !Array.isArray(rawBiomarkers) ||
    typeof totalTests !== 'number' ||
    totalTests < 0 ||
    totalTests !== rawBiomarkers.length ||
    typeof abnormalCount !== 'number' ||
    abnormalCount < 0 ||
    abnormalCount > totalTests ||
    typeof panicCount !== 'number' ||
    panicCount < 0 ||
    panicCount > abnormalCount ||
    typeof hasPanicValues !== 'boolean' ||
    typeof summary !== 'string' ||
    summary.trim().length === 0 ||
    !Array.isArray(rawRecordIds) ||
    rawRecordIds.some((id) => typeof id !== 'string' || id.trim().length === 0)
  ) {
    throw new Error(
      'Respons LabScan tidak lengkap. Hasil tidak dapat ditampilkan dengan aman.',
    );
  }

  const biomarkers: LabBiomarker[] = rawBiomarkers.map((raw) => {
    if (!isRecord(raw)) {
      throw new Error('Baris hasil LabScan memiliki format tidak valid.');
    }

    const name = raw.test_name;
    const code = raw.loinc_code;
    const value = raw.extracted_value;
    const unit = raw.unit;
    const status = raw.status;
    const isPanic = raw.is_panic;
    const refLow = raw.ref_min;
    const refHigh = raw.ref_max;

    if (
      typeof name !== 'string' ||
      name.trim().length === 0 ||
      typeof code !== 'string' ||
      code.trim().length === 0 ||
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      typeof unit !== 'string' ||
      unit.trim().length === 0 ||
      typeof status !== 'string' ||
      !['low', 'normal', 'high', 'panic'].includes(status.toLowerCase()) ||
      typeof isPanic !== 'boolean' ||
      isPanic !== (status.toLowerCase() === 'panic') ||
      typeof refLow !== 'number' ||
      typeof refHigh !== 'number' ||
      !Number.isFinite(refLow) ||
      !Number.isFinite(refHigh) ||
      refLow > refHigh
    ) {
      throw new Error('Nilai hasil LabScan tidak valid atau belum lengkap.');
    }

    return {
      testName: name.trim(),
      loincCode: code.trim(),
      value,
      unit: unit.trim(),
      status: status.toLowerCase() as BiomarkerStatus,
      refLow,
      refHigh,
    };
  });

  const panicAlerts = biomarkers
    .filter((b) => b.status === 'panic')
    .map((b) => `${b.testName}: ${b.value} ${b.unit}`);

  const actualAbnormalCount = biomarkers.filter((b) => b.status !== 'normal').length;

  if (
    hasPanicValues !== (panicAlerts.length > 0) ||
    panicCount !== panicAlerts.length ||
    abnormalCount !== actualAbnormalCount ||
    hasPanicValues !== (panicCount > 0)
  ) {
    throw new Error('Status nilai kritis LabScan tidak konsisten dengan hasilnya.');
  }

  const rawCitations = res.citations;
  if (!Array.isArray(rawCitations)) {
    throw new Error('Sitasi LabScan tidak valid.');
  }
  const citations = rawCitations.map(mapClinicalCitation);

  const rawGuidelines = res.cited_guidelines;
  const citedGuidelines = Array.isArray(rawGuidelines)
    ? rawGuidelines.filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
    : undefined;

  return {
    recordId: (rawRecordIds[0] as string | undefined) ?? null,
    biomarkers,
    hasPanicValues,
    panicAlerts,
    summary: summary.trim(),
    citations,
    citedGuidelines,
  };
}
