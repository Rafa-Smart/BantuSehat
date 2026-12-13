import {
  type SkinRiskCategory,
  type WoundEmergencyLevel,
  type SkinScanHistoryItem,
  type WoundScanHistoryItem,
} from '@/domain/entities/scanner';
import { isRecord } from '@/domain/scanner/scanner-parse-guards';

function nullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Kolom ${field} pada riwayat scan tidak valid.`);
  }
  return value.trim();
}

export function parseSkinScanHistory(value: unknown): SkinScanHistoryItem[] {
  if (!Array.isArray(value)) throw new Error('Respons riwayat DermaScan tidak valid.');
  return value.map((row) => {
    if (!isRecord(row)) throw new Error('Baris riwayat DermaScan tidak valid.');
    const risk = row.risk_level;
    if (
      typeof row.record_id !== 'string' || !row.record_id ||
      typeof row.predicted_class !== 'string' || !row.predicted_class ||
      typeof row.confidence !== 'number' || !Number.isFinite(row.confidence) ||
      row.confidence < 0 || row.confidence > 1 ||
      typeof risk !== 'string' || !['unknown', 'low', 'moderate', 'high', 'urgent'].includes(risk)
    ) throw new Error('Data riwayat DermaScan tidak lengkap.');
    return {
      recordId: row.record_id,
      predictedClass: row.predicted_class,
      confidence: row.confidence,
      riskLevel: risk as SkinRiskCategory,
      imageUrl: nullableString(row.image_url, 'image_url'),
      focusOverlayUrl: nullableString(row.focus_overlay_url, 'focus_overlay_url'),
      createdAt: nullableString(row.created_at, 'created_at'),
    };
  });
}

export function parseWoundScanHistory(value: unknown): WoundScanHistoryItem[] {
  if (!Array.isArray(value)) throw new Error('Respons riwayat WoundScan tidak valid.');
  return value.map((row) => {
    if (!isRecord(row)) throw new Error('Baris riwayat WoundScan tidak valid.');
    const level = row.emergency_level;
    if (
      typeof row.record_id !== 'string' || !row.record_id ||
      typeof row.wound_type !== 'string' || !row.wound_type ||
      typeof row.infection_signs !== 'boolean' ||
      (row.tetanus_risk != null && typeof row.tetanus_risk !== 'boolean') ||
      (level != null && (typeof level !== 'string' || !['green', 'yellow', 'red'].includes(level)))
    ) throw new Error('Data riwayat WoundScan tidak lengkap.');
    return {
      recordId: row.record_id,
      woundType: row.wound_type,
      infectionSigns: row.infection_signs,
      tetanusRisk: (row.tetanus_risk as boolean | null | undefined) ?? null,
      emergencyLevel: (level as WoundEmergencyLevel | null | undefined) ?? null,
      clinicalSummary: nullableString(row.clinical_summary, 'clinical_summary'),
      imageUrl: nullableString(row.image_url, 'image_url'),
      createdAt: nullableString(row.created_at, 'created_at'),
    };
  });
}
