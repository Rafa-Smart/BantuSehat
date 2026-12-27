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
        {eye === 0 ? 'Mata kanan · tutup mata kiri' : 'Mata kiri · tutup mata kanan'}
      </h2>
      <p className="text-sm font-semibold text-navy-900">Adakah garis yang tampak lebih gelap atau tegas daripada yang lain?</p>
      <p className="text-xs text-text-muted">Tatap titik di tengah. Bila ada, ketuk garis itu (atau angka jamnya). Bila semuanya sama, pilih &quot;Semua garis sama tegas&quot;, lalu tekan lanjut.</p>
      <svg viewBox="0 0 240 240" className="mx-auto h-80 w-80 sm:h-[26rem] sm:w-[26rem] rounded-full border border-sky-200 bg-white" role="img" aria-label="Astigmatic Clock Dial">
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
        {eye === 0 ? 'Lanjut ke Mata Kiri' : 'Lihat Hasil'}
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
  const rightDesc = rightUniform ? 'semua garis tampak sama tegas' : `garis jam ${rightAxes.join(', ')} tampak lebih tegas (${rightOrtho ? 'sudah dicek dengan garis tegak lurusnya (+90°)' : 'belum cocok saat dicek dengan garis tegak lurusnya (+90°)'})`;
  const leftDesc = leftUniform ? 'semua garis tampak sama tegas' : `garis jam ${leftAxes.join(', ')} tampak lebih tegas (${leftOrtho ? 'sudah dicek dengan garis tegak lurusnya (+90°)' : 'belum cocok saat dicek dengan garis tegak lurusnya (+90°)'})`;
  const lensNote = usesLens ? 'Saat tes Anda menggunakan kacamata/lensa kontak.' : 'Saat tes Anda tidak menggunakan kacamata/lensa kontak.';
  const guidance = allUniform ? 'Kali ini tidak ada garis yang tampak lebih tegas dari yang lain. Meski begitu, hasil ini tidak menyingkirkan mata silinder (astigmatisme). Periksakan ukuran kacamata (refraksi) bila penglihatan terasa berbayang atau mata cepat lelah.' : status === 'consult' ? 'Pada minimal satu mata, ada garis yang konsisten tampak lebih tegas dibanding garis tegak lurusnya (+90°). Sebaiknya periksakan ukuran kacamata (refraksi) ke dokter mata atau optometris untuk memastikan ada tidaknya mata silinder (astigmatisme).' : 'Ada garis yang terasa lebih tegas, tetapi belum cocok saat dicek dengan garis tegak lurusnya (+90°). Ulangi tes pada jarak 40–50 cm dengan cahaya merata, atau periksakan langsung bila keluhan tidak hilang.';
  const interpretation = `Mata kanan: ${rightDesc}.\nMata kiri: ${leftDesc}.\n${lensNote}\n\n${guidance} Tes ini berdasarkan apa yang Anda lihat, bukan diagnosis, dan tidak menghitung besar silinder atau ukuran kacamata.`;
  const summaryText = `Tes pola garis BantuSehat (tes awal): kanan ${rightUniform ? 'seragam' : `jam ${rightAxes.join(',')} (${rightOrtho ? '90° konsisten' : '90° belum konsisten'})`} · kiri ${leftUniform ? 'seragam' : `jam ${leftAxes.join(',')} (${leftOrtho ? '90° konsisten' : '90° belum konsisten'})`} · koreksi lensa: ${usesLens ? 'ya' : 'tidak'}. Bukan pemeriksaan ukuran kacamata (refraksi).`;
  return (
    <ScreeningResultCard
      title="Hasil Tes Pola Garis" status={status}
      reliability={consistent ? 'medium' : 'low'} reliabilityNote="Konsistensi jawaban Anda, bukan ketepatan medis"
      metrics={[
        { label: 'Mata Kanan', value: rightUniform ? 'Sama tegas' : `Jam ${rightAxes.join(', ')}`, sublabel: rightUniform ? 'Tidak ada garis yang lebih tegas' : rightOrtho ? 'Cocok saat dicek +90°' : 'Belum cocok saat dicek +90°', tone: rightUniform ? 'green' : rightOrtho ? 'rose' : 'amber' },
        { label: 'Mata Kiri', value: leftUniform ? 'Sama tegas' : `Jam ${leftAxes.join(', ')}`, sublabel: leftUniform ? 'Tidak ada garis yang lebih tegas' : leftOrtho ? 'Cocok saat dicek +90°' : 'Belum cocok saat dicek +90°', tone: leftUniform ? 'green' : leftOrtho ? 'rose' : 'amber' },
        { label: 'Cek Garis Tegak Lurus', value: allUniform ? 'Tidak diperlukan' : consistent ? 'Konsisten' : 'Belum konsisten', sublabel: allUniform ? 'Semua garis tampak sama tegas' : consistent ? 'Perbedaan tetap terlihat saat dicek tegak lurus' : 'Ulangi pada jarak 40–50 cm dengan pandangan tetap', tone: allUniform ? 'green' : consistent ? 'rose' : 'amber' },
      ]}
      interpretation={interpretation}
      whenToSeeDoctor="Periksakan ke dokter mata bila Anda sering sakit kepala saat membaca, silau di malam hari, atau huruf tampak berbayang."
      shareableSummary={summaryText}
      chatHandoff={{ instrumentTab: 'astigmatism', instrumentLabel: 'Tes Pola Garis', summary: summaryText, measurementId }}
      saving={saving} saveError={saveError}
      onRetrySave={() => void persistResult()} onRetake={startTest}
    />
  );
}
