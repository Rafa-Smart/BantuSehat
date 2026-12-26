'use client';

import { REFERENCE_CARD_WIDTH_MM } from '@/composition/measurements';
import type { MeasurementRecordDto } from '@/composition/measurements';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { TEST_GUIDES } from '@/domain/early-detection/test-guides';
import { TestGuideCard } from '@/presentation/components/test-guide-card';
import { BarComparisonChart, SparklineTrendChart } from '@/presentation/components/screening-charts';
import { ScreeningPracticeBanner, ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import type { IndicativeStatus, ReliabilityGrade } from '@/presentation/components/screening-flow-shell';
import type { AcuityDirection, VisualAcuityEyeSummary } from '@/domain/services/visual-acuity-staircase';

function TumblingE({ direction, size }: { direction: AcuityDirection; size: number }) {
  const angle = { up: -90, right: 0, down: 90, left: 180 }[direction];
  return (
    <svg width={size} height={size} viewBox="0 0 5 5" aria-label="Simbol Tumbling E" role="img">
      <g transform={`rotate(${angle} 2.5 2.5)`} fill="currentColor">
        <rect x="0" y="0" width="1" height="5" /><rect x="0" y="0" width="5" height="1" />
        <rect x="0" y="2" width="5" height="1" /><rect x="0" y="4" width="5" height="1" />
      </g>
    </svg>
  );
}

function LandoltC({ direction, size }: { direction: AcuityDirection; size: number }) {
  const angle = { right: 0, down: 90, left: 180, up: 270 }[direction];
  const r = 40; const halfGap = Math.asin(10 / 40);
  const x1 = 50 + r * Math.cos(halfGap); const y1 = 50 + r * Math.sin(halfGap);
  const x2 = 50 + r * Math.cos(-halfGap); const y2 = 50 + r * Math.sin(-halfGap);
  const arcPath = `M ${x1.toFixed(3)} ${y1.toFixed(3)} A ${r} ${r} 0 1 1 ${x2.toFixed(3)} ${y2.toFixed(3)}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Simbol Landolt C" role="img">
      <g transform={`rotate(${angle} 50 50)`}>
        <path d={arcPath} fill="none" stroke="currentColor" strokeWidth="20" strokeLinecap="butt" />
      </g>
    </svg>
  );
}

function OptotypeDisplay({ sizePx, crowdingBars, optotype, direction }: { sizePx: number; crowdingBars: boolean; optotype: 'tumbling_e' | 'landolt_c'; direction: AcuityDirection }) {
  const bar = Math.max(2, Math.min(10, Math.round(sizePx / 5)));
  const gap = Math.max(4, Math.min(24, Math.round(sizePx * 0.5)));
  return (
    <div className="flex min-h-[280px] items-center justify-center rounded-2xl border-2 border-sky-200 bg-white py-4 text-navy-950">
      <div className="flex flex-col items-center">
        {crowdingBars ? <span className="block bg-navy-900" style={{ width: sizePx, height: bar, marginBottom: gap }} /> : null}
        <div className="flex items-center">
          {crowdingBars ? <span className="block bg-navy-900" style={{ width: bar, height: sizePx, marginRight: gap }} /> : null}
          {optotype === 'landolt_c' ? <LandoltC direction={direction} size={sizePx} /> : <TumblingE direction={direction} size={sizePx} />}
          {crowdingBars ? <span className="block bg-navy-900" style={{ width: bar, height: sizePx, marginLeft: gap }} /> : null}
        </div>
        {crowdingBars ? <span className="block bg-navy-900" style={{ width: sizePx, height: bar, marginTop: gap }} /> : null}
      </div>
    </div>
  );
}

function AcuityQuestion({ optotype }: { optotype: 'tumbling_e' | 'landolt_c' }) {
  return (
    <div className="rounded-xl bg-sky-50 p-3 text-center">
      <p className="text-sm font-bold text-navy-800">{optotype === 'tumbling_e' ? 'Ke mana jari-jari huruf E menghadap?' : 'Ke mana celah lingkaran menghadap?'}</p>
      <p className="mt-0.5 text-xs text-text-muted">Tekan tombol arah yang sama di bawah huruf. Contoh: jari-jari E menghadap ke kanan, tekan &quot;Kanan →&quot;.</p>
    </div>
  );
}

function AcuityDpad({ onSelect, allowUnsure }: { onSelect: (dir: AcuityDirection | null) => void; allowUnsure: boolean }) {
  return (
    <div className="mx-auto flex max-w-xs flex-col items-center gap-2">
      <button type="button" onClick={() => onSelect('up')} className="h-16 w-32 rounded-2xl border-2 border-sky-300 bg-white text-lg font-bold text-navy-800 hover:bg-sky-50">↑ Atas</button>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => onSelect('left')} className="h-16 w-32 rounded-2xl border-2 border-sky-300 bg-white text-lg font-bold text-navy-800 hover:bg-sky-50">← Kiri</button>
        {allowUnsure ? <button type="button" onClick={() => onSelect(null)} className="h-16 w-28 rounded-2xl bg-sky-100 text-base font-bold text-navy-800 hover:bg-sky-200">Buram</button> : <div className="w-28" />}
        <button type="button" onClick={() => onSelect('right')} className="h-16 w-32 rounded-2xl border-2 border-sky-300 bg-white text-lg font-bold text-navy-800 hover:bg-sky-50">Kanan →</button>
      </div>
      <button type="button" onClick={() => onSelect('down')} className="h-16 w-32 rounded-2xl border-2 border-sky-300 bg-white text-lg font-bold text-navy-800 hover:bg-sky-50">↓ Bawah</button>
    </div>
  );
}

export interface PrepareStageProps {
  optotype: 'tumbling_e' | 'landolt_c'; setOptotype: (v: 'tumbling_e' | 'landolt_c') => void;
  crowdingBars: boolean; setCrowdingBars: (v: boolean) => void;
  usesLens: boolean; setUsesLens: (v: boolean) => void;
  calibrationWidthPx: number; setCalibrationWidthPx: (v: number) => void;
  pixelsPerMm: number | null; calibrated: boolean;
  showRecalibrate: boolean; setShowRecalibrate: (v: boolean) => void;
  handleSaveCalibration: () => void; startPractice: () => void;
}

export function PrepareStage({ optotype, setOptotype, crowdingBars, setCrowdingBars, usesLens, setUsesLens, calibrationWidthPx, setCalibrationWidthPx, pixelsPerMm, calibrated, showRecalibrate, setShowRecalibrate, handleSaveCalibration, startPractice }: PrepareStageProps) {
  return (
    <div className="space-y-4">
      <TestGuideCard id="acuity" />
      <FrostedGlassCard padding="p-6" className="space-y-4">
        <h2 className="text-lg font-bold text-navy-800">Langkah 1 · Pilih bentuk huruf</h2>
        <p className="text-sm text-text-body">Pilih salah satu. Bila ragu, biarkan pilihan awal (huruf E).</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(['tumbling_e', 'landolt_c'] as const).map((op) => (
            <button key={op} type="button" aria-pressed={optotype === op} onClick={() => setOptotype(op)} className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left ${optotype === op ? 'bg-navy-800 text-white' : 'border border-sky-200 bg-white text-navy-800'}`}>
              <span className={`shrink-0 ${optotype === op ? 'text-white' : 'text-navy-900'}`}>{op === 'tumbling_e' ? <TumblingE direction="right" size={36} /> : <LandoltC direction="right" size={36} />}</span>
              <span className="text-sm"><strong className="block">{op === 'tumbling_e' ? 'Huruf E (disarankan)' : 'Lingkaran bercelah'}</strong>{op === 'tumbling_e' ? 'Jawab ke mana jari-jari E menghadap.' : 'Jawab ke mana celah lingkaran menghadap.'}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-navy-800">
          <label className="flex items-center gap-2"><input type="checkbox" checked={crowdingBars} onChange={(e) => setCrowdingBars(e.target.checked)} />Tampilkan garis pembatas di sekitar huruf (opsional)</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={usesLens} onChange={(e) => setUsesLens(e.target.checked)} />Menggunakan kacamata / lensa kontak</label>
        </div>
      </FrostedGlassCard>
      <FrostedGlassCard padding="p-6" className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-navy-800">Langkah 2 · Atur ukuran layar dengan kartu ({REFERENCE_CARD_WIDTH_MM} mm)</h3>
          {calibrated ? <button type="button" onClick={() => setShowRecalibrate(true)} className="text-xs font-bold text-sky-700 hover:underline">Atur Ulang Layar</button> : null}
        </div>
        {calibrated ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">Layar sudah diatur ({pixelsPerMm!.toFixed(2)} px/mm) &amp; tersimpan untuk semua tes mata.</div>
            <button type="button" onClick={startPractice} className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700">Langkah 3 · Mulai Latihan (2 kali)</button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-text-muted">Supaya ukuran huruf tepat, tempelkan kartu ATM/KTP ke layar, lalu geser penggeser sampai kotak biru di bawah sama lebar dengan kartu Anda. Cukup dilakukan sekali.</p>
            <div style={{ width: `${calibrationWidthPx}px` }} className="mx-auto flex h-11 items-center justify-center rounded-xl border-2 border-navy-800 bg-sky-100 text-xs font-extrabold text-navy-800">85,6 mm</div>
            <input type="range" min={180} max={520} value={calibrationWidthPx} onChange={(e) => setCalibrationWidthPx(Number(e.target.value))} className="w-full" />
            <button type="button" onClick={handleSaveCalibration} className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700">Simpan Pengaturan Layar</button>
          </div>
        )}
      </FrostedGlassCard>
    </div>
  );
}

export interface PracticeStageProps {
  practiceDone: number; practiceFeedback: string | null;
  crowdingBars: boolean; optotype: 'tumbling_e' | 'landolt_c'; direction: AcuityDirection;
  startActive: () => void; handlePracticeAnswer: (dir: AcuityDirection | null) => void;
}

export function PracticeStage({ practiceDone, practiceFeedback, crowdingBars, optotype, direction, startActive, handlePracticeAnswer }: PracticeStageProps) {
  return (
    <div className="space-y-4">
      <ScreeningPracticeBanner message={`Latihan ${practiceDone + 1} dari 2: belum dihitung sebagai hasil.`} onSkip={startActive} />
      <FrostedGlassCard padding="p-6" className="space-y-4">
        <AcuityQuestion optotype={optotype} />
        <OptotypeDisplay sizePx={84} crowdingBars={crowdingBars} optotype={optotype} direction={direction} />
        {practiceFeedback ? <p className="text-center text-sm font-semibold text-navy-800">{practiceFeedback}</p> : null}
        <AcuityDpad onSelect={handlePracticeAnswer} allowUnsure={false} />
      </FrostedGlassCard>
    </div>
  );
}

export interface ActiveStageProps {
  eye: 'right' | 'left'; eyeReady: boolean; setEyeReady: (v: boolean) => void;
  currentLogMar: number; stairView: { trialCount: number; reversalCount: number; progressFraction: number };
  optotypePx: number; crowdingBars: boolean; optotype: 'tumbling_e' | 'landolt_c'; direction: AcuityDirection;
  handleActiveAnswer: (dir: AcuityDirection | null) => void;
}

export function ActiveStage({ eye, eyeReady, setEyeReady, currentLogMar, stairView, optotypePx, crowdingBars, optotype, direction, handleActiveAnswer }: ActiveStageProps) {
  if (!eyeReady) return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">Langkah {eye === 'right' ? '1' : '2'} dari 2</p>
      <h2 className="text-xl font-bold text-navy-800">Siapkan {eye === 'right' ? 'Mata Kanan' : 'Mata Kiri'}</h2>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-text-body">
        <li>Tutup mata {eye === 'right' ? 'kiri' : 'kanan'} dengan telapak tangan, tanpa menekan kelopak.</li>
        <li>Duduk sekitar 2 meter dari layar.</li>
        <li>Tekan tombol di bawah, lalu jawab arah setiap huruf yang muncul.</li>
      </ol>
      <button type="button" onClick={() => setEyeReady(true)} className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700">Mulai Uji {eye === 'right' ? 'Mata Kanan' : 'Mata Kiri'}</button>
    </FrostedGlassCard>
  );
  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <div className="flex items-center justify-between text-xs font-bold text-navy-800">
        <span>Sedang menguji: {eye === 'right' ? 'Mata Kanan (tutup mata kiri)' : 'Mata Kiri (tutup mata kanan)'}</span>
        <span className="text-text-muted" title={`Tingkat kesulitan ${currentLogMar.toFixed(1)} logMAR`}>Huruf ke-{stairView.trialCount + 1}</span>
      </div>
      <AcuityQuestion optotype={optotype} />
      <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
        <div className="h-full rounded-full bg-sky-600 transition-all" style={{ width: `${Math.round(stairView.progressFraction * 100)}%` }} />
      </div>
      <OptotypeDisplay sizePx={optotypePx} crowdingBars={crowdingBars} optotype={optotype} direction={direction} />
      <AcuityDpad onSelect={(d) => void handleActiveAnswer(d)} allowUnsure />
      <p className="text-center text-xs text-text-muted">Tidak yakin atau huruf sudah buram? Tekan <strong>Buram</strong>. Jangan menebak.</p>
      <TestGuideCard id="acuity" compact />
    </FrostedGlassCard>
  );
}

export interface ResultStageProps {
  rightSummary: VisualAcuityEyeSummary; leftSummary: VisualAcuityEyeSummary;
  history: MeasurementRecordDto[]; optotype: 'tumbling_e' | 'landolt_c'; usesLens: boolean;
  saving: boolean; saveError: string | null; measurementId: string | null;
  persistResult: (r: VisualAcuityEyeSummary, l: VisualAcuityEyeSummary) => Promise<void>;
  onRetake: () => void;
}

export function ResultStage({ rightSummary, leftSummary, history, optotype, usesLens, saving, saveError, measurementId, persistResult, onRetake }: ResultStageProps) {
  const worst = Math.max(rightSummary.estimatedLogMar, leftSummary.estimatedLogMar);
  const rel: ReliabilityGrade = rightSummary.reliabilityGrade === 'low' || leftSummary.reliabilityGrade === 'low' ? 'low' : rightSummary.reliabilityGrade === 'medium' || leftSummary.reliabilityGrade === 'medium' ? 'medium' : 'high';
  const status: IndicativeStatus = worst < 0.20 && rel !== 'low' ? 'normal' : worst < 0.30 ? 'monitor' : 'consult';
  const trend = history.map((h) => Number(h.result.right_logmar_estimate)).filter((v) => Number.isFinite(v)).reverse();
  const summaryText = `Ketajaman Mata (Perkiraan Awal): Ka ${rightSummary.snellenEquivalent} (${rightSummary.estimatedLogMar.toFixed(2)} logMAR) · Ki ${leftSummary.snellenEquivalent} (${leftSummary.estimatedLogMar.toFixed(2)} logMAR) · Optotype: ${optotype} · Koreksi lensa: ${usesLens ? 'ya' : 'tidak'}`;
  return (
    <ScreeningResultCard
      title="Hasil Tes Ketajaman Mata" status={status} reliability={rel} purpose={TEST_GUIDES.acuity.purpose}
      reliabilityNote={`Konsistensi jawaban · titik balik (reversal) Ka ${rightSummary.reversals}, Ki ${leftSummary.reversals}`}
      metrics={[
        { label: 'Mata Kanan', value: rightSummary.snellenEquivalent, sublabel: `${rightSummary.estimatedLogMar.toFixed(2)} logMAR` },
        { label: 'Mata Kiri', value: leftSummary.snellenEquivalent, sublabel: `${leftSummary.estimatedLogMar.toFixed(2)} logMAR` },
        { label: 'Jumlah Tes', value: String(rightSummary.trials + leftSummary.trials), sublabel: `Buram: ${rightSummary.unsureCount + leftSummary.unsureCount}` },
      ]}
      chart={<div className="space-y-3">
        <BarComparisonChart title="Perbandingan Ketajaman Mata Kanan dan Kiri (makin tinggi makin tajam)" items={[
          { label: `Mata Kanan (${rightSummary.snellenEquivalent})`, value: Math.max(0.1, 1.1 - rightSummary.estimatedLogMar), maxValue: 1.2, valueText: `${rightSummary.estimatedLogMar.toFixed(2)} logMAR`, colorClass: 'bg-sky-600' },
          { label: `Mata Kiri (${leftSummary.snellenEquivalent})`, value: Math.max(0.1, 1.1 - leftSummary.estimatedLogMar), maxValue: 1.2, valueText: `${leftSummary.estimatedLogMar.toFixed(2)} logMAR`, colorClass: 'bg-navy-800' },
        ]} />
        {trend.length >= 2 ? <SparklineTrendChart title="Tren logMAR Mata Kanan (makin rendah makin tajam)" values={trend} unit="logMAR" /> : null}
      </div>}
      interpretation={status === 'consult' ? 'Perkiraan pada salah satu mata sudah mencapai batas yang perlu ditindaklanjuti, yaitu 6/12 (≥0,30 logMAR). Ulangi tes pada jarak 2 meter dengan cahaya yang baik, lalu periksakan mata Anda ke Puskesmas atau tenaga kesehatan.' : status === 'monitor' ? 'Hasil Anda perlu dipantau (0,20–0,29 logMAR, atau jawaban kurang konsisten). Ulangi tes pada jarak 2 meter yang tetap, atau periksakan ke tenaga kesehatan bila penglihatan jauh terasa kabur.' : 'Perkiraan kedua mata masih dalam batas baik (<0,20 logMAR) dan jawaban Anda cukup konsisten. Hasil ini tetap perkiraan awal dan tidak menyingkirkan gangguan mata lain atau menggantikan pemeriksaan lengkap.'}
      whenToSeeDoctor="Segera cari pertolongan bila penglihatan turun mendadak, mata sangat nyeri, muncul kilatan cahaya atau bayangan seperti tirai, atau sebagian pandangan hilang. Hasil tes mandiri yang baik tidak menyingkirkan masalah mata."
      shareableSummary={summaryText}
      chatHandoff={{ instrumentTab: 'visual_acuity', instrumentLabel: 'Ketajaman Mata', summary: summaryText, measurementId }}
      saving={saving} saveError={saveError}
      onRetrySave={() => void persistResult(rightSummary, leftSummary)}
      onRetake={onRetake}
    />
  );
}
