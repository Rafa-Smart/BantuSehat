'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  createUuidV4,
  deleteMeasurementRecord,
  listMeasurementRecords,
  saveMeasurementRecord,
  type MeasurementRecordDto,
} from '@/data/measurements/measurement-client';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import {
  ScreeningResultCard,
  ScreeningStageStepper,
  type IndicativeStatus,
  type MethodologyReference,
  type ScreeningStage,
} from '@/presentation/components/screening-flow-shell';

const METHODOLOGY: MethodologyReference = {
  title: 'Tugas Persepsi Garis Radial (Eksploratif)',
  protocolSummary:
    'Mengamati 12 garis radial (posisi jam 1–12) tiap mata pada jarak 40–50 cm, mengetuk arah yang tampak lebih gelap, ' +
    'dan mengonfirmasi perbandingannya terhadap aksis tegak lurus (+90°).',
  metricNotes: 'Mencatat garis yang dirasa lebih tegas. Hasil tidak menghitung sumbu atau kekuatan silinder.',
  validationStatus:
    'Dial buatan BantuSehat ini belum divalidasi terhadap refraksi subjektif/objektif. Tidak diketahui sensitivitas atau spesifisitasnya untuk astigmatisme.',
  citations: [
    'Benjamin WJ. Borish’s Clinical Refraction (2nd Ed.) — Astigmatic Dial Screening.',
  ],
  limitations: 'Tugas visual subjektif, bukan alat refraksi resmi. Tidak dapat memastikan ada/tidaknya astigmatisme atau menentukan resep kacamata.',
};

export function AstigmatismScreen() {
  const [usesLens, setUsesLens] = useState(false);
  const [started, setStarted] = useState(false);
  const [eye, setEye] = useState<0 | 1 | 2>(0);
  const [rightUniform, setRightUniform] = useState(true);
  const [leftUniform, setLeftUniform] = useState(true);
  const [rightAxes, setRightAxes] = useState<number[]>([]);
  const [leftAxes, setLeftAxes] = useState<number[]>([]);
  const [rightOrtho, setRightOrtho] = useState(true);
  const [leftOrtho, setLeftOrtho] = useState(true);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[]>([]);

  const loadHistory = async () => {
    try {
      const rows = await listMeasurementRecords('astigmatism', 15);
      setHistory(rows);
    } catch {
      // Ignore unauthenticated history fetch errors.
    }
  };

  useEffect(() => {
    let cancelled = false;
    listMeasurementRecords('astigmatism', 15)
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        // Ignore unauthenticated history fetch errors.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const currentUniform = eye === 0 ? rightUniform : leftUniform;
  const currentAxes = eye === 0 ? rightAxes : leftAxes;
  const currentOrtho = eye === 0 ? rightOrtho : leftOrtho;
  const stage: ScreeningStage = !started ? 'prepare' : eye < 2 ? 'active' : 'result';

  const startTest = () => {
    setStarted(true);
    setEye(0);
    setRightUniform(true);
    setLeftUniform(true);
    setRightAxes([]);
    setLeftAxes([]);
    setRightOrtho(true);
    setLeftOrtho(true);
    setMeasurementId(null);
    setSaveError(null);
  };

  const toggleHour = (h: number) => {
    if (eye === 0) {
      setRightUniform(false);
      setRightAxes((prev) => (prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h].sort((a, b) => a - b)));
    } else {
      setLeftUniform(false);
      setLeftAxes((prev) => (prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h].sort((a, b) => a - b)));
    }
  };

  const setUniform = (uniform: boolean) => {
    if (eye === 0) {
      setRightUniform(uniform);
      if (uniform) setRightAxes([]);
    } else {
      setLeftUniform(uniform);
      if (uniform) setLeftAxes([]);
    }
  };

  const persistResult = async () => {
    const id = measurementId ?? createUuidV4();
    setMeasurementId(id);
    setSaving(true);
    setSaveError(null);
    const consistent = (rightUniform || rightOrtho) && (leftUniform || leftOrtho);
    try {
      await saveMeasurementRecord({
        id,
        instrument_id: 'astigmatism',
        source_type: 'astigmatic_dial_response',
        measured_at: new Date().toISOString(),
        protocol_version: 'astigmatism-dial-2.0',
        algorithm_version: 'astigmatism-ortho-2.0',
        quality_status: consistent ? 'indicative' : 'fair',
        result: {
          right_uniform: rightUniform,
          right_darker_axes: rightUniform ? [] : rightAxes,
          left_uniform: leftUniform,
          left_darker_axes: leftUniform ? [] : leftAxes,
          right_ortho_confirmed: rightUniform ? true : rightOrtho,
          left_ortho_confirmed: leftUniform ? true : leftOrtho,
          uses_corrective_lens: usesLens,
        },
        metadata: {
          platform: 'web',
          viewing_distance_cm: 45,
          reliability_grade: consistent ? 'medium' : 'low',
        },
      });
      await loadHistory();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.');
    } finally {
      setSaving(false);
    }
  };

  const confirmEyeStep = async () => {
    if (!currentUniform && currentAxes.length === 0) {
      setSaveError('Pilih minimal satu arah jam yang lebih gelap, atau pilih semua garis seragam.');
      return;
    }
    setSaveError(null);
    if (eye === 0) {
      setEye(1);
      return;
    }
    setEye(2);
    await persistResult();
  };

  const primaryHour = currentAxes[0];
  const orthoHour = primaryHour !== undefined ? ((primaryHour + 2) % 12) + 1 : undefined;
  const hasDiff = !rightUniform || !leftUniform;

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
            Penglihatan · Tugas Garis Radial
          </p>
          <h1 className="text-2xl font-bold text-navy-800">
            Tugas Persepsi Garis Radial
          </h1>
        </div>
        <Link
          href="/app/deteksi-dini"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50"
        >
          Katalog Tes
        </Link>
      </div>

      <ScreeningStageStepper current={stage} methodology={METHODOLOGY} includePractice={false} />

      {!started ? (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <p className="text-sm text-text-body">
            Skrining indikatif untuk melihat apakah sebagian garis radial tampak lebih gelap atau tegas.
            Bukan alat diagnosis, tidak menghitung diopter/silinder, dan tidak menggantikan pemeriksaan refraksi.
          </p>
          <label className="flex items-center gap-2 text-sm font-medium text-navy-800">
            <input
              type="checkbox"
              checked={usesLens}
              onChange={(e) => setUsesLens(e.target.checked)}
            />
            Menggunakan kacamata / lensa kontak (jarak nyaman ±40–50 cm)
          </label>
          <button
            type="button"
            onClick={startTest}
            className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700"
          >
            Mulai Tes Mata Kanan
          </button>
        </FrostedGlassCard>
      ) : eye < 2 ? (
        <FrostedGlassCard padding="p-6" className="space-y-4 text-center">
          <h2 className="text-base font-bold text-navy-800">
            {eye === 0
              ? 'Langkah 1/2 · Tutup Mata Kiri (Uji Mata Kanan)'
              : 'Langkah 2/2 · Tutup Mata Kanan (Uji Mata Kiri)'}
          </h2>
          <p className="text-xs text-text-muted">
            Fokus pada titik tengah. Klik langsung garis yang tampak lebih pekat atau pilih angka jam.
          </p>
          <svg
            viewBox="0 0 240 240"
            className="mx-auto h-64 w-64 rounded-full border border-sky-200 bg-white"
            role="img"
            aria-label="Astigmatic Clock Dial"
          >
            {Array.from({ length: 12 }, (_, idx) => {
              const h = idx + 1;
              const angle = ((h * 30 - 90) * Math.PI) / 180;
              const x1 = 120 + Math.cos(angle) * 20;
              const y1 = 120 + Math.sin(angle) * 20;
              const x2 = 120 + Math.cos(angle) * 96;
              const y2 = 120 + Math.sin(angle) * 96;
              const lx = 120 + Math.cos(angle) * 109;
              const ly = 120 + Math.sin(angle) * 109 + 4;
              const selected = currentAxes.includes(h);
              return (
                <g key={h} onClick={() => toggleHour(h)} className="cursor-pointer">
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={selected ? '#e11d48' : '#061d2b'}
                    strokeWidth={selected ? 4 : 2.4}
                    strokeLinecap="round"
                  />
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={selected ? 800 : 600}
                    fill={selected ? '#e11d48' : '#4d6977'}
                  >
                    {h}
                  </text>
                </g>
              );
            })}
            <circle cx={120} cy={120} r={4} fill="#07394c" />
          </svg>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setUniform(true)}
              className={`rounded-full px-4 py-2 text-xs font-bold ${
                currentUniform
                  ? 'bg-navy-800 text-white'
                  : 'border border-sky-200 bg-white text-navy-800'
              }`}
            >
              Semua garis sama tegas
            </button>
            <button
              type="button"
              onClick={() => setUniform(false)}
              className={`rounded-full px-4 py-2 text-xs font-bold ${
                !currentUniform
                  ? 'bg-rose-600 text-white'
                  : 'border border-sky-200 bg-white text-navy-800'
              }`}
            >
              Ada garis lebih gelap
            </button>
          </div>
          {!currentUniform ? (
            <div className="space-y-3">
              <div className="flex flex-wrap justify-center gap-1.5">
                {Array.from({ length: 12 }, (_, idx) => {
                  const h = idx + 1;
                  const sel = currentAxes.includes(h);
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => toggleHour(h)}
                      className={`h-9 w-9 rounded-lg text-xs font-bold ${
                        sel
                          ? 'bg-rose-600 text-white'
                          : 'border border-sky-200 bg-white text-navy-800'
                      }`}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
              {primaryHour !== undefined && orthoHour !== undefined ? (
                <label className="flex items-center justify-center gap-2 rounded-xl bg-sky-50 p-3 text-xs font-semibold text-navy-800">
                  <input
                    type="checkbox"
                    checked={currentOrtho}
                    onChange={(e) =>
                      eye === 0 ? setRightOrtho(e.target.checked) : setLeftOrtho(e.target.checked)
                    }
                  />
                  Konfirmasi 90°: Garis jam {primaryHour} lebih pekat daripada jam {orthoHour}
                </label>
              ) : null}
            </div>
          ) : null}
          {saveError ? <p className="text-xs font-semibold text-rose-700">{saveError}</p> : null}
          <button
            type="button"
            onClick={() => void confirmEyeStep()}
            className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700"
          >
            {eye === 0 ? 'Lanjut ke Mata Kiri' : 'Lihat Hasil Indikatif'}
          </button>
        </FrostedGlassCard>
      ) : (
        (() => {
          const allUniform = rightUniform && leftUniform;
          const consistent = (rightUniform || rightOrtho) && (leftUniform || leftOrtho);
          const status: IndicativeStatus = allUniform
            ? 'normal'
            : hasDiff && ((!rightUniform && rightOrtho) || (!leftUniform && leftOrtho))
              ? 'consult'
              : 'monitor';
          const rightDesc = rightUniform
            ? 'semua garis radial tampak seragam'
            : `garis jam ${rightAxes.join(', ')} tampak lebih tegas (${rightOrtho ? 'terkonfirmasi terhadap aksis +90°' : 'belum terkonfirmasi terhadap aksis +90°'})`;
          const leftDesc = leftUniform
            ? 'semua garis radial tampak seragam'
            : `garis jam ${leftAxes.join(', ')} tampak lebih tegas (${leftOrtho ? 'terkonfirmasi terhadap aksis +90°' : 'belum terkonfirmasi terhadap aksis +90°'})`;
          const lensNote = usesLens
            ? 'Saat tes Anda menggunakan kacamata/lensa kontak.'
            : 'Saat tes Anda tidak menggunakan kacamata/lensa kontak.';
          const guidance = allUniform
            ? 'Pada sesi ini tidak tampak perbedaan ketegasan antar arah garis. Meski demikian, hasil seragam tidak menyingkirkan astigmatisme; lakukan pemeriksaan refraksi bila penglihatan terasa berbayang atau cepat lelah.'
            : status === 'consult'
              ? 'Perbedaan ketegasan garis terkonfirmasi konsisten terhadap aksis +90° pada minimal satu mata. Pertimbangkan pemeriksaan refraksi langsung ke dokter mata atau optometris untuk memastikan ada tidaknya astigmatisme.'
              : 'Ada garis yang dirasa lebih tegas, tetapi konfirmasi tegak lurus (+90°) belum konsisten. Ulangi tes pada jarak 40–50 cm dengan pencahayaan merata, atau periksa langsung bila keluhan menetap.';
          const interpretation =
            `Mata kanan: ${rightDesc}.\n` +
            `Mata kiri: ${leftDesc}.\n` +
            `${lensNote}\n\n` +
            `${guidance} Tugas ini bersifat subjektif dan non-diagnostik, serta tidak menghitung kekuatan silinder atau resep kacamata.`;
          const summaryText =
            `Tugas garis radial BantuSehat (eksploratif): kanan ${rightUniform ? 'seragam' : `jam ${rightAxes.join(',')} (${rightOrtho ? '90° konsisten' : '90° belum konsisten'})`} · ` +
            `kiri ${leftUniform ? 'seragam' : `jam ${leftAxes.join(',')} (${leftOrtho ? '90° konsisten' : '90° belum konsisten'})`} · ` +
            `koreksi lensa: ${usesLens ? 'ya' : 'tidak'}. Bukan pemeriksaan refraksi.`;
          return (
            <ScreeningResultCard
              title="Hasil Tugas Persepsi Garis Radial"
              status={status}
              reliability={consistent ? 'medium' : 'low'}
              reliabilityNote="Respons konsisten pada tugas, bukan validitas klinis"
              metrics={[
                {
                  label: 'Mata Kanan',
                  value: rightUniform ? 'Seragam' : `Jam ${rightAxes.join(', ')}`,
                  sublabel: rightUniform
                    ? 'Tidak ada garis dominan'
                    : rightOrtho
                      ? 'Terkonfirmasi +90°'
                      : 'Belum terkonfirmasi +90°',
                  tone: rightUniform ? 'green' : rightOrtho ? 'rose' : 'amber',
                },
                {
                  label: 'Mata Kiri',
                  value: leftUniform ? 'Seragam' : `Jam ${leftAxes.join(', ')}`,
                  sublabel: leftUniform
                    ? 'Tidak ada garis dominan'
                    : leftOrtho
                      ? 'Terkonfirmasi +90°'
                      : 'Belum terkonfirmasi +90°',
                  tone: leftUniform ? 'green' : leftOrtho ? 'rose' : 'amber',
                },
                {
                  label: 'Konfirmasi 90°',
                  value: allUniform ? 'Tidak diperlukan' : consistent ? 'Konsisten' : 'Belum konsisten',
                  sublabel: allUniform
                    ? 'Semua garis tampak seragam'
                    : consistent
                      ? 'Perbedaan konsisten pada aksis tegak lurus'
                      : 'Ulangi pada jarak 40–50 cm dengan fokus stabil',
                  tone: allUniform ? 'green' : consistent ? 'rose' : 'amber',
                },
              ]}
              interpretation={interpretation}
              whenToSeeDoctor="Konsultasikan ke dokter mata jika sering sakit kepala saat membaca, silau di malam hari, atau huruf tampak berbayang."
              shareableSummary={summaryText}
              chatHandoff={{
                instrumentTab: 'astigmatism',
                instrumentLabel: 'Tugas Persepsi Garis Radial',
                summary: summaryText,
                measurementId,
              }}
              saving={saving}
              saveError={saveError}
              onRetrySave={() => void persistResult()}
              onRetake={startTest}
            />
          );
        })()
      )}

      {history.length > 0 ? (
        <FrostedGlassCard padding="p-5" className="space-y-2">
          <h3 className="text-sm font-bold text-navy-800">Riwayat Tugas Pola Garis</h3>
          {history.slice(0, 5).map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between border-b border-slate-100 py-2 text-xs last:border-0"
            >
              <div>
                <p className="font-semibold text-navy-800">
                  Ka: {item.result.right_uniform === true ? 'Seragam' : `Jam ${Array.isArray(item.result.right_darker_axes) ? item.result.right_darker_axes.join(',') : '-'}`} · Ki:{' '}
                  {item.result.left_uniform === true ? 'Seragam' : `Jam ${Array.isArray(item.result.left_darker_axes) ? item.result.left_darker_axes.join(',') : '-'}`}
                </p>
                <p className="text-text-muted">{item.measured_at.slice(0, 16).replace('T', ' ')}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await deleteMeasurementRecord(item.id);
                  await loadHistory();
                }}
                className="text-rose-600 hover:underline"
              >
                Hapus
              </button>
            </div>
          ))}
        </FrostedGlassCard>
      ) : null}
    </main>
  );
}
