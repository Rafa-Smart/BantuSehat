'use client';

import Link from 'next/link';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ScreeningStageStepper, type MethodologyReference } from '@/presentation/components/screening-flow-shell';
import { useAstigmatismScreen } from './use-astigmatism-screen';
import { AstigmatismActiveStage, AstigmatismResultStage } from './astigmatism-screen-stages';

const METHODOLOGY: MethodologyReference = {
  title: 'Tugas Persepsi Garis Radial (Eksploratif)',
  protocolSummary: 'Mengamati 12 garis radial (posisi jam 1–12) tiap mata pada jarak 40–50 cm, mengetuk arah yang tampak lebih gelap, dan mengonfirmasi perbandingannya terhadap aksis tegak lurus (+90°).',
  metricNotes: 'Mencatat garis yang dirasa lebih tegas. Hasil tidak menghitung sumbu atau kekuatan silinder.',
  validationStatus: 'Dial buatan BantuSehat ini belum divalidasi terhadap refraksi subjektif/objektif. Tidak diketahui sensitivitas atau spesifisitasnya untuk astigmatisme.',
  citations: ['Benjamin WJ. Borish\'s Clinical Refraction (2nd Ed.) — Astigmatic Dial Screening.'],
  limitations: 'Tugas visual subjektif, bukan alat refraksi resmi. Tidak dapat memastikan ada/tidaknya astigmatisme atau menentukan resep kacamata.',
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
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">Penglihatan · Tugas Garis Radial</p>
          <h1 className="text-2xl font-bold text-navy-800">Tugas Persepsi Garis Radial</h1>
        </div>
        <Link href="/app/deteksi-dini" className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50">Katalog Tes</Link>
      </div>

      <ScreeningStageStepper current={stage} methodology={METHODOLOGY} includePractice={false} />

      {!started && (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <p className="text-sm text-text-body">Skrining indikatif untuk melihat apakah sebagian garis radial tampak lebih gelap atau tegas. Bukan alat diagnosis, tidak menghitung diopter/silinder, dan tidak menggantikan pemeriksaan refraksi.</p>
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
          <h3 className="text-sm font-bold text-navy-800">Riwayat Tugas Pola Garis</h3>
          {history.slice(0, 5).map((item) => (
            <div key={item.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-xs last:border-0">
              <div>
                <p className="font-semibold text-navy-800">Ka: {item.result.right_uniform === true ? 'Seragam' : `Jam ${Array.isArray(item.result.right_darker_axes) ? item.result.right_darker_axes.join(',') : '-'}`} · Ki: {item.result.left_uniform === true ? 'Seragam' : `Jam ${Array.isArray(item.result.left_darker_axes) ? item.result.left_darker_axes.join(',') : '-'}`}</p>
                <p className="text-text-muted">{item.measured_at.slice(0, 16).replace('T', ' ')}</p>
              </div>
              <button type="button" onClick={() => void deleteHistoryItem(item.id)} className="text-rose-600 hover:underline">Hapus</button>
            </div>
          ))}
        </FrostedGlassCard>
      )}
    </main>
  );
}
