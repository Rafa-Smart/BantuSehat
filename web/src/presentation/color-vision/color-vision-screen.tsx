'use client';

import Link from 'next/link';
import { deleteMeasurementRecord } from '@/composition/measurements';
import { rgbToHex } from '@/domain/services/color-plate-generator';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { BarComparisonChart } from '@/presentation/components/screening-charts';
import { ScreeningResultCard, ScreeningStageStepper, type MethodologyReference } from '@/presentation/components/screening-flow-shell';
import { useColorVisionScreen } from './use-color-vision-screen';

const METHODOLOGY: MethodologyReference = {
  title: 'Tugas Persepsi Warna Buatan (Eksploratif)',
  protocolSummary: '12 plat pseudo-isokromatik prosedural dengan luminance jitter: 2 plat kontrol (#1 & #7), 4 plat Protan, 4 plat Deutan, dan 2 plat Tritan dengan pilihan 4-AFC + "Tidak terlihat".',
  metricNotes: 'Dua kontrol hanya memeriksa pemahaman instruksi. Jumlah jawaban benar bukan akurasi diagnostik dan tidak menentukan tipe defisiensi warna.',
  validationStatus: 'Plat dibuat secara prosedural oleh BantuSehat dan belum dibandingkan dengan Ishihara, HRR, atau anomaloskop. Sensitivitas dan spesifisitas versi ini belum diketahui.',
  citations: ['Birch J. Diagnosis of Defective Colour Vision — Confusion Axis Testing.'],
  limitations: 'Bukan tes Ishihara/HRR dan tidak dapat mendiagnosis atau mengklasifikasikan protan, deutan, atau tritan. Gamut, kecerahan, filter, dan profil warna layar dapat mengubah stimulus.',
};

export function ColorVisionScreen() {
  const { plates, answers, seed, started, score, saving, saveError, history, stage, activePlate, choices, start, answer, persistScore, missedAxes, dynamicStatus, dynamicInterpretation, measurementIdRef, setSaveError, loadHistory } = useColorVisionScreen();

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">Penglihatan · 12 Plat Multi-Sumbu</p>
          <h1 className="text-2xl font-bold text-navy-800">Skrining Persepsi Warna (Indikatif)</h1>
        </div>
        <Link href="/app/deteksi-dini" className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50">Katalog Tes</Link>
      </div>

      <ScreeningStageStepper current={stage} methodology={METHODOLOGY} includePractice={false} />

      {!started ? (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <p className="text-sm text-text-body">Plat titik berwarna prosedural BantuSehat (bukan plat Ishihara) mencakup 2 plat kontrol serta sumbu Protan (merah), Deutan (hijau), dan Tritan (biru-kuning). Bukan alat diagnosis.</p>
          <div className="rounded-xl bg-sky-50 p-3 text-xs font-medium text-navy-800">Checklist Layar: Kecerahan optimal · Matikan Night Light / True Tone · Ruangan terang · Kedua mata terbuka.</div>
          <button type="button" onClick={start} className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700">Mulai Skrining Warna</button>
        </FrostedGlassCard>
      ) : !score && activePlate ? (
        <FrostedGlassCard padding="p-6" className="space-y-4 text-center">
          <div className="flex items-center justify-between text-xs font-bold text-navy-800">
            <span>Plat {answers.length + 1} dari {plates.length}</span>
            <span>{Math.round(((answers.length + 1) / plates.length) * 100)}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
            <div className="h-full rounded-full bg-sky-600 transition-all" style={{ width: `${Math.round(((answers.length + 1) / plates.length) * 100)}%` }} />
          </div>
          <div className="mx-auto inline-block rounded-2xl bg-slate-800 p-4">
            <svg viewBox="-1 -1 2 2" className="h-60 w-60" role="img" aria-label={`Plat warna ${answers.length + 1}`}>
              {activePlate.dots.map((d, idx) => <circle key={idx} cx={d.x} cy={d.y} r={d.r} fill={rgbToHex(d.rgb)} />)}
            </svg>
          </div>
          <p className="text-xs text-text-muted">Pilih angka yang terlihat pada plat:</p>
          <div className="mx-auto grid max-w-sm grid-cols-4 gap-2">
            {choices.map((d) => (
              <button key={d} type="button" onClick={() => void answer(d)} className="h-12 rounded-xl border border-sky-200 bg-white text-lg font-extrabold text-navy-800 hover:bg-sky-50">{d}</button>
            ))}
          </div>
          <button type="button" onClick={() => void answer(null)} className="text-xs font-semibold text-text-muted hover:text-navy-800">Tidak terlihat</button>
        </FrostedGlassCard>
      ) : score && dynamicStatus && dynamicInterpretation ? (
        <ScreeningResultCard
          title="Hasil Tugas Persepsi Warna (Eksploratif)"
          status={dynamicStatus}
          reliability={score.controlPassed ? 'medium' : 'low'}
          reliabilityNote={`Pemahaman instruksi: ${score.controlCorrect}/${score.controlTotal} kontrol benar`}
          metrics={[
            { label: 'Skor Total', value: `${score.testCorrect}/${score.testTotal}`, sublabel: 'Plat uji' },
            { label: 'Protan / Deutan', value: `${score.protanCorrect}/${score.protanTotal} · ${score.deutanCorrect}/${score.deutanTotal}`, sublabel: 'Merah · Hijau' },
            { label: 'Tritan', value: `${score.tritanCorrect}/${score.tritanTotal}`, sublabel: 'Biru-Kuning' },
          ]}
          chart={<BarComparisonChart title="Jawaban benar per kelompok stimulus (bukan akurasi klinis)" items={[
            { label: 'Plat Kontrol', value: score.controlCorrect, maxValue: score.controlTotal, valueText: `${score.controlCorrect}/${score.controlTotal}`, colorClass: 'bg-navy-800' },
            { label: 'Sumbu Protan (Merah)', value: score.protanCorrect, maxValue: score.protanTotal, valueText: `${score.protanCorrect}/${score.protanTotal}`, colorClass: 'bg-rose-600' },
            { label: 'Sumbu Deutan (Hijau)', value: score.deutanCorrect, maxValue: score.deutanTotal, valueText: `${score.deutanCorrect}/${score.deutanTotal}`, colorClass: 'bg-emerald-600' },
            { label: 'Sumbu Tritan (Biru-Kuning)', value: score.tritanCorrect, maxValue: score.tritanTotal, valueText: `${score.tritanCorrect}/${score.tritanTotal}`, colorClass: 'bg-sky-600' },
          ]} />}
          interpretation={dynamicInterpretation}
          whenToSeeDoctor="Untuk tes resmi pendidikan/pekerjaan atau keluhan perubahan warna mendadak, periksakan ke dokter spesialis mata."
          shareableSummary={score.controlPassed ? `Tugas persepsi warna BantuSehat (eksploratif): ${score.testCorrect}/${score.testTotal} jawaban benar (P ${score.protanCorrect}/${score.protanTotal}, D ${score.deutanCorrect}/${score.deutanTotal}, T ${score.tritanCorrect}/${score.tritanTotal}).` : undefined}
          saving={saving}
          saveError={!score.controlPassed ? 'Tidak disimpan.' : saveError}
          onRetrySave={score.controlPassed ? () => void persistScore(score, seed) : undefined}
          onRetake={start}
          chatHandoff={score.controlPassed ? { instrumentTab: 'color_vision', instrumentLabel: 'Tes Persepsi Warna 12-Plat', summary: `Skor ${score.testCorrect}/${score.testTotal} (Protan ${score.protanCorrect}/${score.protanTotal}, Deutan ${score.deutanCorrect}/${score.deutanTotal}, Tritan ${score.tritanCorrect}/${score.tritanTotal})`, measurementId: measurementIdRef.current ?? undefined } : undefined}
        />
      ) : null}

      {history.length > 0 && (
        <FrostedGlassCard padding="p-5" className="space-y-2">
          <h3 className="text-sm font-bold text-navy-800">Riwayat Skrining Warna</h3>
          {history.slice(0, 5).map((item) => (
            <div key={item.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-xs last:border-0">
              <div>
                <p className="font-semibold text-navy-800">Tugas persepsi warna eksploratif: {String(item.result.plates_correct ?? '-')}/{String(item.result.plates_total ?? '-')} jawaban benar</p>
                <p className="text-text-muted">{item.measured_at.slice(0, 16).replace('T', ' ')}</p>
              </div>
              <button type="button" onClick={async () => { try { await deleteMeasurementRecord(item.id); await loadHistory(); } catch { setSaveError('Riwayat belum dapat dihapus.'); } }} className="text-rose-600 hover:underline">Hapus</button>
            </div>
          ))}
        </FrostedGlassCard>
      )}
    </main>
  );
}
