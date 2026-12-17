'use client';

import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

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
    <ClinicalDetailPage
      evidenceTopic="visualAcuity"
      title="Tes Ketajaman Penglihatan"
      eyebrow="Penglihatan · Adaptive Staircase"
    >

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
    </ClinicalDetailPage>
  );
}
