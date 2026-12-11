'use client';

// Fasad bersama layar skrining: API ekspor tidak berubah. Isinya dipecah ke modul per bagian.
export type {
  EarlyDetectionChatHandoffProp,
  IndicativeStatus,
  MethodologyReference,
  ReliabilityGrade,
  ScreeningMetricTile,
  ScreeningStage,
} from './screening-flow-types';
export { ScreeningResultCard } from './screening-result-card';
export { ScreeningStageStepper } from './screening-stage-stepper';

export function ScreeningPracticeBanner({
  message,
  onSkip,
}: {
  message: string;
  onSkip?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/90 px-4 py-3">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal-800">
          Mode Latihan (Tidak Dihitung ke Skor)
        </p>
        <p className="text-xs text-teal-900">{message}</p>
      </div>
      {onSkip ? (
        <button
          type="button"
          onClick={onSkip}
          className="rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
        >
          Lewati Latihan
        </button>
      ) : null}
    </div>
  );
}
