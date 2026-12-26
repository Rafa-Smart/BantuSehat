'use client';

import { MeasurementHistoryCard } from '@/presentation/components/measurement-history-card';
import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { ScreeningStageStepper, type MethodologyReference } from '@/presentation/components/screening-flow-shell';
import { useVisualAcuityScreen } from './use-visual-acuity-screen';
import { PrepareStage, PracticeStage, ActiveStage, ResultStage } from './visual-acuity-screen-stages';

const METHODOLOGY: MethodologyReference = {
  title: 'Tes Ketajaman Mata Jarak Jauh',
  protocolSummary: 'Ukuran huruf naik-turun mengikuti jawaban Anda (metode Adaptive Staircase 1-up 2-down, langkah 0,1 logMAR dari 1,0 sampai -0,1). Ada 2 kali latihan, pengaturan layar dengan kartu selebar 85,6 mm, garis pembatas di sekitar huruf (crowding bars), dan tombol "Buram/Tidak Jelas".',
  metricNotes: 'Nilai logMAR dihitung dari rata-rata titik balik jawaban (reversal), lalu diubah ke skala Snellen (mis. 6/6). Ini bukan pemeriksaan ukuran kacamata.',
  validationStatus: 'Huruf E (Tumbling E) dipakai Kemenkes untuk tes mata di masyarakat. Versi layar dan cara hitung BantuSehat belum dibandingkan langsung dengan kartu mata standar (ETDRS), jadi ketepatannya belum diketahui.',
  citations: ['Bastawrous A, et al. Peek Acuity Validation Study. JAMA Ophthalmology. 2015.', 'Ferris FL, et al. ETDRS Visual Acuity Chart Standard. Am J Ophthalmol. 1982.'],
  limitations: 'Tes ini hanya menilai penglihatan jarak jauh, bukan kesehatan mata secara menyeluruh. Kemenkes memakai 6/12 sebagai batas untuk pemeriksaan lanjutan. Ukuran huruf, jarak, kacamata, kecerahan, dan zoom browser dapat memengaruhi hasil.',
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
      title="Tes Ketajaman Mata"
      eyebrow="Penglihatan · Huruf E/C"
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
      <MeasurementHistoryCard instrumentId="visual_acuity" title="Riwayat ketajaman penglihatan" refreshKey={history.length} />
    </ClinicalDetailPage>
  );
}
