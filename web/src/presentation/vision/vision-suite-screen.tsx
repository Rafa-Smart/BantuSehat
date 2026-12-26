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

const TABS = [
  ['contrast', 'Kontras Huruf'],
  ['amsler', 'Garis Kisi (Amsler)'],
  ['jaeger', 'Baca Dekat (Jaeger)'],
  ['duochrome', 'Merah–Hijau (Duokrom)'],
  ['visual_field', 'Luas Pandangan'],
] as const;

export function VisionSuiteScreen({ initialTab }: { initialTab?: string } = {}) {
  const [activeTab, setActiveTab] = useState<VisionTab>(() => pickInitialTest(initialTab, TABS.map(([id]) => id), 'contrast'));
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
      eyebrow="Penglihatan · pilih satu dari 5 tes"
      description="Setiap tes punya panduan sendiri di bawah pilihan. Kerjakan satu per satu, tidak harus berurutan."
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

      <div className="flex flex-wrap gap-2">
        {TABS.map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => {
              setActiveTab(tabId);
              clearSaveStatus();
            }}
            className={`rounded-full px-4 py-2 text-xs font-bold transition ${
              activeTab === tabId
                ? 'bg-navy-800 text-white'
                : 'border border-sky-200 bg-white text-navy-800 hover:bg-sky-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <TestGuideCard id={activeTab} compact defaultOpen />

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
        amsler.amslerDone ? (
          <AmslerResultView session={amsler} saving={saving} saveError={saveError} />
        ) : (
          <AmslerActiveView session={amsler} saving={saving} />
        )
      ) : null}

      {activeTab === 'jaeger' ? (
        jaeger.jaegerDone ? (
          <JaegerResultView session={jaeger} saving={saving} saveError={saveError} savedPpm={savedPpm} />
        ) : (
          <JaegerActiveView
            session={jaeger}
            savedPpm={savedPpm}
            pixelsPerMm={pixelsPerMm}
            calibrationWidthPx={calibrationWidthPx}
            setCalibrationWidthPx={setCalibrationWidthPx}
          />
        )
      ) : null}

      {activeTab === 'duochrome' ? (
        duochrome.duoDone ? (
          <DuochromeResultView session={duochrome} saving={saving} saveError={saveError} />
        ) : (
          <DuochromeActiveView session={duochrome} saving={saving} />
        )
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
