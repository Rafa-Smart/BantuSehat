'use client';

import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { deleteMeasurementRecord } from '@/composition/measurements';
import { rgbToHex } from '@/domain/services/color-plate-generator';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { BarComparisonChart } from '@/presentation/components/screening-charts';
import { TestGuideCard } from '@/presentation/components/test-guide-card';
import { ScreeningResultCard, ScreeningStageStepper, type MethodologyReference } from '@/presentation/components/screening-flow-shell';
import { useColorVisionScreen } from './use-color-vision-screen';

const METHODOLOGY: MethodologyReference = {
  title: 'Tes Membedakan Warna (Tes Awal)',
  protocolSummary: '12 gambar titik warna buatan aplikasi (pseudo-isokromatik) dengan kecerahan acak: 2 gambar kontrol (#1 & #7), 4 gambar merah (Protan), 4 gambar hijau (Deutan), dan 2 gambar biru-kuning (Tritan). Tiap gambar punya 4 pilihan jawaban + "Tidak terlihat".',
  metricNotes: 'Dua gambar kontrol hanya memastikan Anda paham petunjuk. Jumlah jawaban benar bukan ketepatan diagnosis dan tidak menentukan jenis buta warna.',
  validationStatus: 'Gambar dibuat sendiri oleh BantuSehat dan belum dibandingkan dengan tes resmi (Ishihara, HRR, atau anomaloskop). Ketepatan versi ini belum diketahui.',
  citations: ['Birch J. Diagnosis of Defective Colour Vision — Confusion Axis Testing.'],
  limitations: 'Bukan tes Ishihara/HRR dan tidak bisa menentukan jenis buta warna (merah, hijau, atau biru-kuning). Pengaturan warna, kecerahan, dan filter layar dapat mengubah tampilan gambar.',
};

export function ColorVisionScreen() {
  const { plates, answers, seed, started, score, saving, saveError, history, stage, activePlate, choices, start, answer, persistScore, missedAxes, dynamicStatus, dynamicInterpretation, measurementId, setSaveError, loadHistory } = useColorVisionScreen();

  return (
    <ClinicalDetailPage
      evidenceTopic="colorVision"
      title="Tes Membedakan Warna (Tes Awal)"
      eyebrow="Penglihatan · 12 Gambar Titik Warna"
    >

      <ScreeningStageStepper current={stage} methodology={METHODOLOGY} includePractice={false} />

      {stage !== 'result' && <TestGuideCard id="color_vision" compact={stage !== 'prepare'} defaultOpen={stage === 'prepare'} />}

      {!started ? (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <p className="text-sm text-text-body">Gambar titik warna buatan BantuSehat (bukan buku Ishihara): 2 gambar kontrol dan gambar untuk warna merah (Protan), hijau (Deutan), serta biru-kuning (Tritan). Bukan alat diagnosis.</p>
          <div className="rounded-xl bg-sky-50 p-3 text-xs font-medium text-navy-800">Sebelum mulai: layar cukup terang · matikan Night Light/True Tone · ruangan terang · kedua mata terbuka.</div>
          <button type="button" onClick={start} className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700">Mulai Tes Warna</button>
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
            <svg viewBox="-1 -1 2 2" className="aspect-square h-auto w-[min(26rem,82vw)]" role="img" aria-label={`Gambar warna ${answers.length + 1}`}>
              {activePlate.dots.map((d, idx) => <circle key={idx} cx={d.x} cy={d.y} r={d.r} fill={rgbToHex(d.rgb)} />)}
            </svg>
          </div>
          <p className="text-xs text-text-muted">Pilih angka yang terlihat pada gambar:</p>
          <div className="mx-auto grid max-w-sm grid-cols-4 gap-2">
            {choices.map((d) => (
              <button key={d} type="button" onClick={() => void answer(d)} className="h-12 rounded-xl border border-sky-200 bg-white text-lg font-extrabold text-navy-800 hover:bg-sky-50">{d}</button>
            ))}
          </div>
          <button type="button" onClick={() => void answer(null)} className="text-xs font-semibold text-text-muted hover:text-navy-800">Tidak terlihat</button>
        </FrostedGlassCard>
      ) : score && dynamicStatus && dynamicInterpretation ? (
        <ScreeningResultCard
          title="Hasil Tes Membedakan Warna (Tes Awal)"
          status={dynamicStatus}
          reliability={score.controlPassed ? 'medium' : 'low'}
          reliabilityNote={`Paham petunjuk: ${score.controlCorrect}/${score.controlTotal} gambar kontrol benar`}
          metrics={[
            { label: 'Skor Total', value: `${score.testCorrect}/${score.testTotal}`, sublabel: 'Gambar tes' },
            { label: 'Protan / Deutan', value: `${score.protanCorrect}/${score.protanTotal} · ${score.deutanCorrect}/${score.deutanTotal}`, sublabel: 'Merah · Hijau' },
            { label: 'Tritan', value: `${score.tritanCorrect}/${score.tritanTotal}`, sublabel: 'Biru-Kuning' },
          ]}
          chart={<BarComparisonChart title="Jawaban benar per kelompok warna (bukan hasil resmi)" items={[
            { label: 'Gambar Kontrol', value: score.controlCorrect, maxValue: score.controlTotal, valueText: `${score.controlCorrect}/${score.controlTotal}`, colorClass: 'bg-navy-800' },
            { label: 'Kelompok Merah (Protan)', value: score.protanCorrect, maxValue: score.protanTotal, valueText: `${score.protanCorrect}/${score.protanTotal}`, colorClass: 'bg-rose-600' },
            { label: 'Kelompok Hijau (Deutan)', value: score.deutanCorrect, maxValue: score.deutanTotal, valueText: `${score.deutanCorrect}/${score.deutanTotal}`, colorClass: 'bg-emerald-600' },
            { label: 'Kelompok Biru-Kuning (Tritan)', value: score.tritanCorrect, maxValue: score.tritanTotal, valueText: `${score.tritanCorrect}/${score.tritanTotal}`, colorClass: 'bg-sky-600' },
          ]} />}
          interpretation={dynamicInterpretation}
          whenToSeeDoctor="Untuk syarat sekolah atau pekerjaan, atau bila warna tiba-tiba terlihat berbeda, periksakan ke dokter spesialis mata."
          shareableSummary={score.controlPassed ? `Tes membedakan warna BantuSehat (tes awal): ${score.testCorrect}/${score.testTotal} jawaban benar (P ${score.protanCorrect}/${score.protanTotal}, D ${score.deutanCorrect}/${score.deutanTotal}, T ${score.tritanCorrect}/${score.tritanTotal}).` : undefined}
          saving={saving}
          saveError={!score.controlPassed ? 'Tidak disimpan.' : saveError}
          onRetrySave={score.controlPassed ? () => void persistScore(score, seed) : undefined}
          onRetake={start}
          chatHandoff={score.controlPassed ? { instrumentTab: 'color_vision', instrumentLabel: 'Tes Membedakan Warna (12 Gambar)', summary: `Skor ${score.testCorrect}/${score.testTotal} (Protan ${score.protanCorrect}/${score.protanTotal}, Deutan ${score.deutanCorrect}/${score.deutanTotal}, Tritan ${score.tritanCorrect}/${score.tritanTotal})`, measurementId } : undefined}
        />
      ) : null}

      {history.length > 0 && (
        <FrostedGlassCard padding="p-5" className="space-y-2">
          <h3 className="text-sm font-bold text-navy-800">Riwayat Tes Warna</h3>
          {history.slice(0, 5).map((item) => (
            <div key={item.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-xs last:border-0">
              <div>
                <p className="font-semibold text-navy-800">Tes warna (tes awal): {String(item.result.plates_correct ?? '-')}/{String(item.result.plates_total ?? '-')} jawaban benar</p>
                <p className="text-text-muted">{item.measured_at.slice(0, 16).replace('T', ' ')}</p>
              </div>
              <button type="button" onClick={async () => { try { await deleteMeasurementRecord(item.id); await loadHistory(); } catch { setSaveError('Riwayat belum dapat dihapus.'); } }} className="text-rose-600 hover:underline">Hapus</button>
            </div>
          ))}
        </FrostedGlassCard>
      )}
    </ClinicalDetailPage>
  );
}
