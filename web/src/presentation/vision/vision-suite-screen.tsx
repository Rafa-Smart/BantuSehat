'use client';

import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { useState } from 'react';
import { ScreeningStageStepper } from '@/presentation/components/screening-flow-shell';
import { AmslerActiveView } from './suite/amsler-active-view';
import { AmslerResultView } from './suite/amsler-result-view';
import { ContrastActiveView } from './suite/contrast-active-view';
import { ContrastResultView } from './suite/contrast-result-view';
import { DuochromeActiveView } from './suite/duochrome-active-view';
import { DuochromeResultView } from './suite/duochrome-result-view';
import { JaegerActiveView } from './suite/jaeger-active-view';
import { JaegerCalibration } from './suite/jaeger-calibration';
import { GuidedEyeTest } from '@/presentation/early-detection/guided/guided-eye-test';
import { JaegerResultView } from './suite/jaeger-result-view';
import { useAmslerSession } from './suite/use-amsler-session';
import { useContrastSession } from './suite/use-contrast-session';
import { useDisplayCalibration } from './suite/use-display-calibration';
import { useDuochromeSession } from './suite/use-duochrome-session';
import { useJaegerSession } from './suite/use-jaeger-session';
import { useVisionSave } from './suite/use-vision-save';
import { useVisualFieldSession } from './suite/use-visual-field-session';
import { VisualFieldActiveView } from './suite/visual-field-active-view';
import { VisualFieldResultView } from './suite/visual-field-result-view';
import { MeasurementHistoryCard } from '@/presentation/components/measurement-history-card';
import { TestGuideCard } from '@/presentation/components/test-guide-card';
import { pickInitialTest } from '../early-detection/pick-initial-test';
import { VISION_METHODOLOGY, type VisionTab } from './vision-suite-helpers';

const METHODOLOGY = VISION_METHODOLOGY;

const INSTRUMENT: Record<VisionTab, string> = {
  contrast: 'contrast_sensitivity',
  amsler: 'amsler_grid',
  jaeger: 'near_vision_jaeger',
  duochrome: 'duochrome_balance',
  visual_field: 'visual_field_screening',
};

const GUIDED_TABS: readonly VisionTab[] = ['amsler', 'jaeger', 'duochrome'];

const TABS = [
  ['contrast', 'Kontras Huruf'],
  ['amsler', 'Garis Kisi (Amsler)'],
  ['jaeger', 'Baca Dekat (Jaeger)'],
  ['duochrome', 'Merah–Hijau (Duokrom)'],
  ['visual_field', 'Luas Pandangan'],
] as const;

export function VisionSuiteScreen({ initialTab }: { initialTab?: string } = {}) {
  const [activeTab] = useState<VisionTab>(() => pickInitialTest(initialTab, TABS.map(([id]) => id), 'contrast'));
  const { saving, saveMessage, saveError, persistMeasurement, clearSaveStatus } = useVisionSave();
  const { calibrationWidthPx, setCalibrationWidthPx, savedPpm, pixelsPerMm } = useDisplayCalibration();
  const contrast = useContrastSession(persistMeasurement);
  const amsler = useAmslerSession(persistMeasurement);
  const jaeger = useJaegerSession(persistMeasurement, pixelsPerMm);
  const duochrome = useDuochromeSession(persistMeasurement);
  const visualField = useVisualFieldSession(persistMeasurement);
  const { vfRightSummary, vfLeftSummary } = visualField;

  return (
    <ClinicalDetailPage
      evidenceTopic="advancedVision"
      title="Tes Penglihatan Lanjutan"
      eyebrow={`Penglihatan · ${TABS.find(([id]) => id === activeTab)?.[1] ?? ''}`}
      description="Ikuti panduan di bawah, lalu kerjakan tesnya. Untuk tes lain, kembali ke Katalog Tes."
    >

      <ScreeningStageStepper
        current={
          (activeTab === 'contrast' && contrast.csDone) ||
          (activeTab === 'amsler' && amsler.amslerDone) ||
          (activeTab === 'jaeger' && jaeger.jaegerDone) ||
          (activeTab === 'duochrome' && duochrome.duoDone) ||
          (activeTab === 'visual_field' && visualField.vfDone)
            ? 'result'
            : 'active'
        }
        methodology={METHODOLOGY}
        includePractice={false}
      />

      {GUIDED_TABS.includes(activeTab) ? null : <TestGuideCard id={activeTab} compact />}

      {saveMessage ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          {saveMessage}
        </div>
      ) : null}
      {saveError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
          {saveError}
        </div>
      ) : null}

      {activeTab === 'contrast' ? (
        contrast.csDone ? (
          <ContrastResultView session={contrast} saving={saving} saveError={saveError} />
        ) : (
          <ContrastActiveView session={contrast} />
        )
      ) : null}

      {activeTab === 'amsler' ? (
        <GuidedEyeTest
          test="amsler"
          guideId="amsler"
          guided={amsler.guided}
          active={<AmslerActiveView session={amsler} saving={saving} />}
          result={<AmslerResultView session={amsler} saving={saving} saveError={saveError} />}
        />
      ) : null}

      {activeTab === 'jaeger' ? (
        <GuidedEyeTest
          test="jaeger"
          guideId="jaeger"
          guided={jaeger.guided}
          introExtra={savedPpm === null ? <JaegerCalibration calibrationWidthPx={calibrationWidthPx} setCalibrationWidthPx={setCalibrationWidthPx} /> : null}
          active={<JaegerActiveView session={jaeger} pixelsPerMm={pixelsPerMm} />}
          result={<JaegerResultView session={jaeger} saving={saving} saveError={saveError} savedPpm={savedPpm} />}
        />
      ) : null}

      {activeTab === 'duochrome' ? (
        <GuidedEyeTest
          test="duochrome"
          guideId="duochrome"
          guided={duochrome.guided}
          active={<DuochromeActiveView session={duochrome} />}
          result={<DuochromeResultView session={duochrome} saving={saving} saveError={saveError} />}
        />
      ) : null}

      {activeTab === 'visual_field' ? (
        visualField.vfDone && vfRightSummary && vfLeftSummary ? (
          <VisualFieldResultView
            session={visualField}
            vfRightSummary={vfRightSummary}
            vfLeftSummary={vfLeftSummary}
            saving={saving}
            saveError={saveError}
          />
        ) : (
          <VisualFieldActiveView session={visualField} />
        )
      ) : null}
      <MeasurementHistoryCard
        instrumentId={INSTRUMENT[activeTab]}
        title="Riwayat tes ini"
        refreshKey={saveMessage}
      />
    </ClinicalDetailPage>
  );
}
