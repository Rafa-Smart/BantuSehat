'use client';

import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { TestGuideCard } from '@/presentation/components/test-guide-card';
import { ScreeningStageStepper, type MethodologyReference } from '@/presentation/components/screening-flow-shell';
import { useAstigmatismScreen } from './use-astigmatism-screen';
import { AstigmatismActiveStage, AstigmatismResultStage } from './astigmatism-screen-stages';

const METHODOLOGY: MethodologyReference = {
  title: 'Tes Pola Garis Memancar (Tes Awal)',
  protocolSummary: 'Anda melihat 12 garis memancar (posisi jam 1–12) dengan tiap mata pada jarak 40–50 cm, mengetuk garis yang tampak lebih gelap, lalu membandingkannya dengan garis yang tegak lurus (+90°).',
  metricNotes: 'Aplikasi mencatat garis yang terasa lebih tegas. Hasil tidak menghitung arah atau besar silinder.',
  validationStatus: 'Gambar garis buatan BantuSehat ini belum dibandingkan dengan pemeriksaan ukuran kacamata (refraksi). Ketepatannya untuk mendeteksi mata silinder belum diketahui.',
  citations: ['Benjamin WJ. Borish\'s Clinical Refraction (2nd Ed.) — Astigmatic Dial Screening.'],
  limitations: 'Tes ini berdasarkan apa yang Anda lihat, bukan alat ukur kacamata resmi. Tidak bisa memastikan ada tidaknya mata silinder (astigmatisme) atau menentukan ukuran kacamata.',
};

export function AstigmatismScreen() {
  const {
    usesLens, setUsesLens, started, eye, stage,
    rightUniform, leftUniform, rightAxes, leftAxes, rightOrtho, leftOrtho, setRightOrtho, setLeftOrtho,
    currentUniform, currentAxes, currentOrtho, primaryHour, orthoHour, hasDiff,
    saving, saveError, measurementId, history,
    startTest, toggleHour, setUniform, persistResult, confirmEyeStep, deleteHistoryItem,
  } = useAstigmatismScreen();

  return (
    <ClinicalDetailPage
      evidenceTopic="radialLines"
      title="Tes Pola Garis Memancar"
      eyebrow="Penglihatan · Pola Garis"
    >

      <ScreeningStageStepper current={stage} methodology={METHODOLOGY} includePractice={false} />

      {stage !== 'result' && <TestGuideCard id="astigmatism" compact={stage !== 'prepare'} defaultOpen={stage === 'prepare'} />}

      {!started && (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <p className="text-sm text-text-body">Tes awal untuk melihat apakah ada garis yang tampak lebih gelap atau tegas. Bukan alat diagnosis, tidak menghitung ukuran minus/silinder, dan tidak menggantikan pemeriksaan ukuran kacamata (refraksi).</p>
          <label className="flex items-center gap-2 text-sm font-medium text-navy-800">
            <input type="checkbox" checked={usesLens} onChange={(e) => setUsesLens(e.target.checked)} />
            Menggunakan kacamata / lensa kontak (jarak nyaman ±40–50 cm)
          </label>
          <button type="button" onClick={startTest} className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700">Mulai Tes Mata Kanan</button>
        </FrostedGlassCard>
      )}

      {started && eye < 2 && (
        <AstigmatismActiveStage
          eye={eye} currentUniform={currentUniform} currentAxes={currentAxes} currentOrtho={currentOrtho}
          primaryHour={primaryHour} orthoHour={orthoHour} saveError={saveError}
          setRightOrtho={setRightOrtho} setLeftOrtho={setLeftOrtho}
          toggleHour={toggleHour} setUniform={setUniform} confirmEyeStep={confirmEyeStep}
        />
      )}

      {stage === 'result' && (
        <AstigmatismResultStage
          rightUniform={rightUniform} leftUniform={leftUniform} rightAxes={rightAxes} leftAxes={leftAxes}
          rightOrtho={rightOrtho} leftOrtho={leftOrtho} usesLens={usesLens} hasDiff={hasDiff}
          saving={saving} saveError={saveError} measurementId={measurementId}
          persistResult={persistResult} startTest={startTest}
        />
      )}

      {history.length > 0 && (
        <FrostedGlassCard padding="p-5" className="space-y-2">
          <h3 className="text-sm font-bold text-navy-800">Riwayat Tes Pola Garis</h3>
          {history.slice(0, 5).map((item) => (
            <div key={item.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-xs last:border-0">
              <div>
                <p className="font-semibold text-navy-800">Ka: {item.result.right_uniform === true ? 'Sama tegas' : `Jam ${Array.isArray(item.result.right_darker_axes) ? item.result.right_darker_axes.join(',') : '-'}`} · Ki: {item.result.left_uniform === true ? 'Sama tegas' : `Jam ${Array.isArray(item.result.left_darker_axes) ? item.result.left_darker_axes.join(',') : '-'}`}</p>
                <p className="text-text-muted">{item.measured_at.slice(0, 16).replace('T', ' ')}</p>
              </div>
              <button type="button" onClick={() => void deleteHistoryItem(item.id)} className="text-rose-600 hover:underline">Hapus</button>
            </div>
          ))}
        </FrostedGlassCard>
      )}
    </ClinicalDetailPage>
  );
}
