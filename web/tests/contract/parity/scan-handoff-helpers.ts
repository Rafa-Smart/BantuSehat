import type { LabScanResult, SkinScanResult, WoundScanResult } from '@/domain/entities/scanner';
import {
  buildEarlyDetectionChatHandoff,
  buildLabChatHandoff,
  buildSkinChatHandoff,
  buildWoundChatHandoff,
} from '@/data/scanner/scan-chat-handoff';

// Membangun entity web minimal dari input fixture (snake_case netral).
export function buildHandoffFromFixture(input: { kind: string; result: any }) {
  const r = input.result;
  switch (input.kind) {
    case 'skin':
      return buildSkinChatHandoff({
        recordId: r.record_id,
        label: r.label,
        riskCategory: r.risk_category,
        visualDescription: r.visual_description,
        recommendation: r.recommendation,
        abcde: {
          asymmetry: r.abcde.asymmetry,
          borderIrregularity: r.abcde.border_irregularity,
          colorVariegation: r.abcde.color_variegation,
          evolving: r.abcde.evolving,
        },
      } as unknown as SkinScanResult);
    case 'wound':
      return buildWoundChatHandoff({
        recordId: r.record_id,
        label: r.label,
        emergencyLevel: r.emergency_level,
        isInfected: r.is_infected,
        tetanusRisk: r.tetanus_risk,
        recommendation: r.recommendation,
      } as unknown as WoundScanResult);
    case 'lab':
      return buildLabChatHandoff({
        recordId: r.record_id,
        summary: r.summary,
        biomarkers: r.biomarkers.map((b: any) => ({
          testName: b.test_name,
          value: b.value,
          unit: b.unit,
          status: b.status,
        })),
      } as unknown as LabScanResult);
    default:
      return buildEarlyDetectionChatHandoff({
        instrumentLabel: r.instrument_label,
        summary: r.summary,
        status: r.status,
        reliability: r.reliability,
        measurementId: r.measurement_id,
      });
  }
}
