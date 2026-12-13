'use client';

import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import type { IndicativeStatus } from '@/presentation/components/screening-flow-shell';

export interface AstigmatismActiveStageProps {
  eye: 0 | 1 | 2; currentUniform: boolean; currentAxes: number[]; currentOrtho: boolean;
  primaryHour: number | undefined; orthoHour: number | undefined; saveError: string | null;
  setRightOrtho: (v: boolean) => void; setLeftOrtho: (v: boolean) => void;
  toggleHour: (h: number) => void; setUniform: (v: boolean) => void;
  confirmEyeStep: () => void;
}

export function AstigmatismActiveStage({ eye, currentUniform, currentAxes, currentOrtho, primaryHour, orthoHour, saveError, setRightOrtho, setLeftOrtho, toggleHour, setUniform, confirmEyeStep }: AstigmatismActiveStageProps) {
  return (
    <div className="rounded-2xl border border-sky-100 bg-white p-6 shadow-xs space-y-4 text-center">
      <h2 className="text-base font-bold text-navy-800">
        {eye === 0 ? 'Langkah 1/2 · Tutup Mata Kiri (Uji Mata Kanan)' : 'Langkah 2/2 · Tutup Mata Kanan (Uji Mata Kiri)'}
      </h2>
      <p className="text-xs text-text-muted">Fokus pada titik tengah. Klik langsung garis yang tampak lebih pekat atau pilih angka jam.</p>
      <svg viewBox="0 0 240 240" className="mx-auto h-64 w-64 rounded-full border border-sky-200 bg-white" role="img" aria-label="Astigmatic Clock Dial">
        {Array.from({ length: 12 }, (_, idx) => {
          const h = idx + 1;
          const angle = ((h * 30 - 90) * Math.PI) / 180;
          const x1 = 120 + Math.cos(angle) * 20; const y1 = 120 + Math.sin(angle) * 20;
          const x2 = 120 + Math.cos(angle) * 96; const y2 = 120 + Math.sin(angle) * 96;
          const lx = 120 + Math.cos(angle) * 109; const ly = 120 + Math.sin(angle) * 109 + 4;
          const selected = currentAxes.includes(h);
          return (
            <g key={h} onClick={() => toggleHour(h)} className="cursor-pointer">
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={selected ? '#e11d48' : '#061d2b'} strokeWidth={selected ? 4 : 2.4} strokeLinecap="round" />
              <text x={lx} y={ly} textAnchor="middle" fontSize={11} fontWeight={selected ? 800 : 600} fill={selected ? '#e11d48' : '#4d6977'}>{h}</text>
            </g>
          );
        })}
        <circle cx={120} cy={120} r={4} fill="#07394c" />
      </svg>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => setUniform(true)} className={`rounded-full px-4 py-2 text-xs font-bold ${currentUniform ? 'bg-navy-800 text-white' : 'border border-sky-200 bg-white text-navy-800'}`}>Semua garis sama tegas</button>
        <button type="button" onClick={() => setUniform(false)} className={`rounded-full px-4 py-2 text-xs font-bold ${!currentUniform ? 'bg-rose-600 text-white' : 'border border-sky-200 bg-white text-navy-800'}`}>Ada garis lebih gelap</button>
      </div>
      {!currentUniform && (
        <div className="space-y-3">
          <div className="flex flex-wrap justify-center gap-1.5">
            {Array.from({ length: 12 }, (_, idx) => { const h = idx + 1; const sel = currentAxes.includes(h); return (
              <button key={h} type="button" onClick={() => toggleHour(h)} className={`h-9 w-9 rounded-lg text-xs font-bold ${sel ? 'bg-rose-600 text-white' : 'border border-sky-200 bg-white text-navy-800'}`}>{h}</button>
            ); })}
          </div>
          {primaryHour !== undefined && orthoHour !== undefined && (
            <label className="flex items-center justify-center gap-2 rounded-xl bg-sky-50 p-3 text-xs font-semibold text-navy-800">
              <input type="checkbox" checked={currentOrtho} onChange={(e) => eye === 0 ? setRightOrtho(e.target.checked) : setLeftOrtho(e.target.checked)} />
              Konfirmasi 90°: Garis jam {primaryHour} lebih pekat daripada jam {orthoHour}
            </label>
          )}
        </div>
      )}
      {saveError && <p className="text-xs font-semibold text-rose-700">{saveError}</p>}
      <button type="button" onClick={() => void confirmEyeStep()} className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700">
        {eye === 0 ? 'Lanjut ke Mata Kiri' : 'Lihat Hasil Indikatif'}
      </button>
    </div>
  );
}

export interface AstigmatismResultStageProps {
  rightUniform: boolean; leftUniform: boolean; rightAxes: number[]; leftAxes: number[];
  rightOrtho: boolean; leftOrtho: boolean; usesLens: boolean; hasDiff: boolean;
  saving: boolean; saveError: string | null; measurementId: string | null;
  persistResult: () => Promise<void>; startTest: () => void;
}

export function AstigmatismResultStage({ rightUniform, leftUniform, rightAxes, leftAxes, rightOrtho, leftOrtho, usesLens, hasDiff, saving, saveError, measurementId, persistResult, startTest }: AstigmatismResultStageProps) {
  const allUniform = rightUniform && leftUniform;
  const consistent = (rightUniform || rightOrtho) && (leftUniform || leftOrtho);
  const status: IndicativeStatus = allUniform ? 'normal' : hasDiff && ((!rightUniform && rightOrtho) || (!leftUniform && leftOrtho)) ? 'consult' : 'monitor';
  const rightDesc = rightUniform ? 'semua garis radial tampak seragam' : `garis jam ${rightAxes.join(', ')} tampak lebih tegas (${rightOrtho ? 'terkonfirmasi terhadap aksis +90°' : 'belum terkonfirmasi terhadap aksis +90°'})`;
  const leftDesc = leftUniform ? 'semua garis radial tampak seragam' : `garis jam ${leftAxes.join(', ')} tampak lebih tegas (${leftOrtho ? 'terkonfirmasi terhadap aksis +90°' : 'belum terkonfirmasi terhadap aksis +90°'})`;
  const lensNote = usesLens ? 'Saat tes Anda menggunakan kacamata/lensa kontak.' : 'Saat tes Anda tidak menggunakan kacamata/lensa kontak.';
  const guidance = allUniform ? 'Pada sesi ini tidak tampak perbedaan ketegasan antar arah garis. Meski demikian, hasil seragam tidak menyingkirkan astigmatisme; lakukan pemeriksaan refraksi bila penglihatan terasa berbayang atau cepat lelah.' : status === 'consult' ? 'Perbedaan ketegasan garis terkonfirmasi konsisten terhadap aksis +90° pada minimal satu mata. Pertimbangkan pemeriksaan refraksi langsung ke dokter mata atau optometris untuk memastikan ada tidaknya astigmatisme.' : 'Ada garis yang dirasa lebih tegas, tetapi konfirmasi tegak lurus (+90°) belum konsisten. Ulangi tes pada jarak 40–50 cm dengan pencahayaan merata, atau periksa langsung bila keluhan menetap.';
  const interpretation = `Mata kanan: ${rightDesc}.\nMata kiri: ${leftDesc}.\n${lensNote}\n\n${guidance} Tugas ini bersifat subjektif dan non-diagnostik, serta tidak menghitung kekuatan silinder atau resep kacamata.`;
  const summaryText = `Tugas garis radial BantuSehat (eksploratif): kanan ${rightUniform ? 'seragam' : `jam ${rightAxes.join(',')} (${rightOrtho ? '90° konsisten' : '90° belum konsisten'})`} · kiri ${leftUniform ? 'seragam' : `jam ${leftAxes.join(',')} (${leftOrtho ? '90° konsisten' : '90° belum konsisten'})`} · koreksi lensa: ${usesLens ? 'ya' : 'tidak'}. Bukan pemeriksaan refraksi.`;
  return (
    <ScreeningResultCard
      title="Hasil Tugas Persepsi Garis Radial" status={status}
      reliability={consistent ? 'medium' : 'low'} reliabilityNote="Respons konsisten pada tugas, bukan validitas klinis"
      metrics={[
        { label: 'Mata Kanan', value: rightUniform ? 'Seragam' : `Jam ${rightAxes.join(', ')}`, sublabel: rightUniform ? 'Tidak ada garis dominan' : rightOrtho ? 'Terkonfirmasi +90°' : 'Belum terkonfirmasi +90°', tone: rightUniform ? 'green' : rightOrtho ? 'rose' : 'amber' },
        { label: 'Mata Kiri', value: leftUniform ? 'Seragam' : `Jam ${leftAxes.join(', ')}`, sublabel: leftUniform ? 'Tidak ada garis dominan' : leftOrtho ? 'Terkonfirmasi +90°' : 'Belum terkonfirmasi +90°', tone: leftUniform ? 'green' : leftOrtho ? 'rose' : 'amber' },
        { label: 'Konfirmasi 90°', value: allUniform ? 'Tidak diperlukan' : consistent ? 'Konsisten' : 'Belum konsisten', sublabel: allUniform ? 'Semua garis tampak seragam' : consistent ? 'Perbedaan konsisten pada aksis tegak lurus' : 'Ulangi pada jarak 40–50 cm dengan fokus stabil', tone: allUniform ? 'green' : consistent ? 'rose' : 'amber' },
      ]}
      interpretation={interpretation}
      whenToSeeDoctor="Konsultasikan ke dokter mata jika sering sakit kepala saat membaca, silau di malam hari, atau huruf tampak berbayang."
      shareableSummary={summaryText}
      chatHandoff={{ instrumentTab: 'astigmatism', instrumentLabel: 'Tugas Persepsi Garis Radial', summary: summaryText, measurementId }}
      saving={saving} saveError={saveError}
      onRetrySave={() => void persistResult()} onRetake={startTest}
    />
  );
}
