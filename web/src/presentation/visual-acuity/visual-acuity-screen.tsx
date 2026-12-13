'use client';

import Link from 'next/link';
import { ScreeningStageStepper, type MethodologyReference } from '@/presentation/components/screening-flow-shell';
import { useVisualAcuityScreen } from './use-visual-acuity-screen';
import { PrepareStage, PracticeStage, ActiveStage, ResultStage } from './visual-acuity-screen-stages';

const METHODOLOGY: MethodologyReference = {
  title: 'Skrining Ketajaman Penglihatan Jarak Jauh',
  protocolSummary: 'Menggunakan algoritma Adaptive Staircase 1-up 2-down (step 0,1 logMAR dari 1,0 hingga -0,1), 2 percobaan latihan, kalibrasi kartu ISO 85,6 mm, crowding bars, dan opsi "Buram/Tidak Jelas".',
  metricNotes: 'Estimasi logMAR dirata-ratakan dari titik reversal lalu ditampilkan sebagai ekuivalen Snellen; ini bukan hasil refraksi klinis.',
  validationStatus: 'Tumbling E digunakan dalam skrining komunitas Kemenkes. Implementasi layar dan algoritma BantuSehat belum dibandingkan langsung dengan kartu standar/ETDRS; akurasi versi ini belum diketahui.',
  citations: ['Bastawrous A, et al. Peek Acuity Validation Study. JAMA Ophthalmology. 2015.', 'Ferris FL, et al. ETDRS Visual Acuity Chart Standard. Am J Ophthalmol. 1982.'],
  limitations: 'Hanya menilai ketajaman jarak jauh, bukan kesehatan mata secara menyeluruh. Kemenkes memakai 6/12 sebagai batas tindak lanjut skrining sederhana. Ukuran optotipe, jarak, koreksi kacamata, kecerahan, dan skala browser dapat memengaruhi hasil.',
};

export function VisualAcuityScreen() {
  const {
    stage, setStage, optotype, setOptotype, crowdingBars, setCrowdingBars, usesLens, setUsesLens,
    calibrationWidthPx, setCalibrationWidthPx, pixelsPerMm, calibrated, showRecalibrate, setShowRecalibrate,
    practiceDone, practiceFeedback, eye, eyeReady, setEyeReady,
    stairView, direction, rightSummary, leftSummary, saving, saveError, measurementId, history,
    currentLogMar, optotypePx,
    handleSaveCalibration, startPractice, startActive, handlePracticeAnswer, handleActiveAnswer, persistResult,
  } = useVisualAcuityScreen();

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">Penglihatan · Adaptive Staircase</p>
          <h1 className="text-2xl font-bold text-navy-800">Tes Ketajaman Penglihatan</h1>
        </div>
        <Link href="/app/deteksi-dini" className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50">Katalog Tes</Link>
      </div>

      <ScreeningStageStepper current={stage} methodology={METHODOLOGY} />

      {stage === 'prepare' && (
        <PrepareStage
          optotype={optotype} setOptotype={setOptotype}
          crowdingBars={crowdingBars} setCrowdingBars={setCrowdingBars}
          usesLens={usesLens} setUsesLens={setUsesLens}
          calibrationWidthPx={calibrationWidthPx} setCalibrationWidthPx={setCalibrationWidthPx}
          pixelsPerMm={pixelsPerMm} calibrated={calibrated}
          showRecalibrate={showRecalibrate} setShowRecalibrate={setShowRecalibrate}
          handleSaveCalibration={handleSaveCalibration} startPractice={startPractice}
        />
      )}

      {stage === 'practice' && (
        <PracticeStage
          practiceDone={practiceDone} practiceFeedback={practiceFeedback}
          crowdingBars={crowdingBars} optotype={optotype} direction={direction}
          startActive={startActive} handlePracticeAnswer={handlePracticeAnswer}
        />
      )}

      {stage === 'active' && (
        <ActiveStage
          eye={eye} eyeReady={eyeReady} setEyeReady={setEyeReady}
          currentLogMar={currentLogMar} stairView={stairView}
          optotypePx={optotypePx} crowdingBars={crowdingBars}
          optotype={optotype} direction={direction}
          handleActiveAnswer={handleActiveAnswer}
        />
      )}

      {stage === 'result' && rightSummary && leftSummary && (
        <ResultStage
          rightSummary={rightSummary} leftSummary={leftSummary}
          history={history} optotype={optotype} usesLens={usesLens}
          saving={saving} saveError={saveError} measurementId={measurementId}
          persistResult={persistResult} onRetake={() => setStage('prepare')}
        />
      )}
    </main>
  );
}
