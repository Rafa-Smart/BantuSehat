'use client';

import { useState } from 'react';
import Link from 'next/link';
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
import { VISION_METHODOLOGY, type VisionTab } from './vision-suite-helpers';

const METHODOLOGY = VISION_METHODOLOGY;

const TABS = [
  ['contrast', 'Sensitivitas Kontras'],
  ['amsler', 'Amsler Grid'],
  ['jaeger', 'Baca Dekat (Jaeger)'],
  ['duochrome', 'Duokrom'],
  ['visual_field', 'Lapang Pandang'],
] as const;

export function VisionSuiteScreen() {
  const [activeTab, setActiveTab] = useState<VisionTab>('contrast');
  const { saving, saveMessage, saveError, persistMeasurement, clearSaveStatus } = useVisionSave();
  const { calibrationWidthPx, setCalibrationWidthPx, savedPpm, pixelsPerMm } = useDisplayCalibration();
  const contrast = useContrastSession(persistMeasurement);
  const amsler = useAmslerSession(persistMeasurement);
  const jaeger = useJaegerSession(persistMeasurement, pixelsPerMm);
  const duochrome = useDuochromeSession(persistMeasurement);
  const visualField = useVisualFieldSession(persistMeasurement);
  const { vfRightSummary, vfLeftSummary } = visualField;

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
            Penglihatan Lanjutan · 5 Modul Psikometrik
          </p>
          <h1 className="text-2xl font-bold text-navy-800">Tes Penglihatan Lanjutan</h1>
        </div>
        <Link
          href="/app/deteksi-dini"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50"
        >
          Katalog Tes
        </Link>
      </div>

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
    </main>
  );
}
