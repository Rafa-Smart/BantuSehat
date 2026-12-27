import type { HearingConsistency } from '@/domain/services/hearing-interpretation';
import { buildHearingAnswerSheet } from '@/domain/early-detection/hearing-answer-sheet';
import type { HughsonWestlakeResponse, HughsonWestlakeSummary } from '@/domain/services/hearing-screening';
import type { StereoCheckState } from '../hearing-screening-helpers';

interface RecordInput {
  id: string;
  summary: HughsonWestlakeSummary;
  check: HearingConsistency | null;
  reliability: string;
  headphoneConfirmed: boolean;
  quietRoomConfirmed: boolean;
  stereoCheck: StereoCheckState;
  responses: readonly HughsonWestlakeResponse[];
}

/** Bentuk catatan pengukuran yang disimpan untuk satu kali tes nada. */
export function buildHearingRecord({ id, summary, check, reliability, headphoneConfirmed, quietRoomConfirmed, stereoCheck, responses }: RecordInput) {
  return {
    id,
    instrument_id: 'hearing_screening',
    source_type: 'pure_tone_response',
    measured_at: new Date().toISOString(),
    protocol_version: 'hughson-westlake-uncalibrated-2.0',
    algorithm_version: 'hw-adaptive-2.0',
    quality_status: 'indicative' as const,
    result: {
      right_heard_hz: summary.rightHeardHz,
      left_heard_hz: summary.leftHeardHz,
      right_threshold_rel_db: summary.rightThresholdRelDb,
      left_threshold_rel_db: summary.leftThresholdRelDb,
      catch_trials_total: summary.catchTrialsTotal,
      catch_false_positives: summary.catchFalsePositives,
      false_positive_rate: summary.falsePositiveRate,
      asymmetric_alert: summary.asymmetricAlert,
      calibrated: false,
      answer_sheet: buildHearingAnswerSheet(summary, responses),
    },
    metadata: {
      platform: 'web',
      headphone_confirmed: headphoneConfirmed,
      quiet_room_confirmed: quietRoomConfirmed,
      stereo_check: stereoCheck,
      reliability_grade: reliability,
      retest_1000hz_consistent: check?.consistent ?? null,
      level_correction: 'iso389-relative-to-1000hz',
    },
  };
}
