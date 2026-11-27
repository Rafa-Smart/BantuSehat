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
import {
  buildColorDigitChoices,
  buildExtendedColorSession,
  rgbToHex,
  scoreColorSession,
  type ColorPlate,
  type ColorScreeningScore,
} from '@/domain/services/color-plate-generator';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { BarComparisonChart } from '@/presentation/components/screening-charts';
import {
  ScreeningResultCard,
  ScreeningStageStepper,
  type MethodologyReference,
  type ScreeningStage,
} from '@/presentation/components/screening-flow-shell';

const METHODOLOGY: MethodologyReference = {
  title: 'Skrining Persepsi Warna 12-Plat Multi-Sumbu (Non-Ishihara)',
  protocolSummary:
    '12 plat pseudo-isokromatik prosedural dengan luminance jitter: 2 plat kontrol (#1 & #7), ' +
    '4 plat Protan, 4 plat Deutan, dan 2 plat Tritan dengan pilihan 4-AFC + "Tidak terlihat".',
  metricNotes: 'Valid bila kedua plat kontrol benar. Skor diuraikan per sumbu warna.',
  citations: ['Birch J. Diagnosis of Defective Colour Vision — Confusion Axis Testing.'],
  limitations: 'Bukan plat Ishihara resmi; warna monitor/filter layar dapat memengaruhi hasil.',
};

function createSeed(): number {
  return Date.now() % 1000000;
}

export function ColorVisionScreen() {
  const [plates, setPlates] = useState<ColorPlate[]>([]);
  const [answers, setAnswers] = useState<Array<number | null>>([]);
  const [seed, setSeed] = useState(0);
  const [started, setStarted] = useState(false);
  const [score, setScore] = useState<ColorScreeningScore | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[]>([]);

  const loadHistory = async () => {
    try {
      const rows = await listMeasurementRecords('color_vision', 15);
      setHistory(rows);
    } catch {
      // Ignore unauthenticated history load.
    }
  };

  useEffect(() => {
    let cancelled = false;
    listMeasurementRecords('color_vision', 15)
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        // Ignore unauthenticated history load.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const start = () => {
    const nextSeed = createSeed();
    setSeed(nextSeed);
    setPlates(buildExtendedColorSession(nextSeed));
    setAnswers([]);
    setScore(null);
    setSaveError(null);
    setStarted(true);
  };

  const persistScore = async (s: ColorScreeningScore, usedSeed: number) => {
    setSaving(true);
    setSaveError(null);
    try {
      await saveMeasurementRecord({
        id: createUuidV4(),
        instrument_id: 'color_vision',
        source_type: 'color_plate_response',
        measured_at: new Date().toISOString(),
        protocol_version: 'color-plates-12-2.0',
        algorithm_version: 'color-multiaxis-2.0',
        quality_status: 'indicative',
        result: {
          plates_total: s.platesTotal,
          plates_correct: s.platesCorrect,
          control_passed: s.controlPassed,
          test_total: s.testTotal,
          test_correct: s.testCorrect,
          protan_correct: s.protanCorrect,
          protan_total: s.protanTotal,
          deutan_correct: s.deutanCorrect,
          deutan_total: s.deutanTotal,
          tritan_correct: s.tritanCorrect,
          tritan_total: s.tritanTotal,
          screen_outcome: s.outcome,
        },
        metadata: {
          platform: 'web',
          seed: usedSeed,
          plate_type: 'procedural_multiaxis_12',
          reliability_grade: s.controlPassed ? 'high' : 'low',
        },
      });
      await loadHistory();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.');
    } finally {
      setSaving(false);
    }
  };

  const answer = async (digit: number | null) => {
    const nextAnswers = [...answers, digit];
    setAnswers(nextAnswers);
    if (nextAnswers.length < plates.length) return;
    const computed = scoreColorSession(plates, nextAnswers);
    setScore(computed);
    if (computed.controlPassed) {
      await persistScore(computed, seed);
    }
  };

  const stage: ScreeningStage = !started ? 'prepare' : score ? 'result' : 'active';
  const activePlate = plates[answers.length];
  const choices = activePlate ? buildColorDigitChoices(activePlate.digit, seed + answers.length * 19) : [];

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
            Penglihatan · 12 Plat Multi-Sumbu
          </p>
          <h1 className="text-2xl font-bold text-navy-800">
            Skrining Persepsi Warna (Indikatif)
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
            Plat titik berwarna prosedural BantuSehat (bukan plat Ishihara) mencakup 2 plat kontrol serta sumbu Protan (merah), Deutan (hijau), dan Tritan (biru-kuning). Bukan alat diagnosis.
          </p>
          <div className="rounded-xl bg-sky-50 p-3 text-xs font-medium text-navy-800">
            Checklist Layar: Kecerahan optimal · Matikan Night Light / True Tone · Ruangan terang · Kedua mata terbuka.
          </div>
          <button
            type="button"
            onClick={start}
            className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700"
          >
            Mulai Skrining Warna
          </button>
        </FrostedGlassCard>
      ) : !score && activePlate ? (
        <FrostedGlassCard padding="p-6" className="space-y-4 text-center">
          <div className="flex items-center justify-between text-xs font-bold text-navy-800">
            <span>
              Plat {answers.length + 1} dari {plates.length}
            </span>
            <span>{Math.round(((answers.length + 1) / plates.length) * 100)}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
            <div
              className="h-full rounded-full bg-sky-600 transition-all"
              style={{ width: `${Math.round(((answers.length + 1) / plates.length) * 100)}%` }}
            />
          </div>
          <div className="mx-auto inline-block rounded-2xl bg-slate-800 p-4">
            <svg viewBox="-1 -1 2 2" className="h-60 w-60" role="img" aria-label={`Plat warna ${answers.length + 1}`}>
              {activePlate.dots.map((d, idx) => (
                <circle key={idx} cx={d.x} cy={d.y} r={d.r} fill={rgbToHex(d.rgb)} />
              ))}
            </svg>
          </div>
          <p className="text-xs text-text-muted">Pilih angka yang terlihat pada plat:</p>
          <div className="mx-auto grid max-w-sm grid-cols-4 gap-2">
            {choices.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => void answer(d)}
                className="h-12 rounded-xl border border-sky-200 bg-white text-lg font-extrabold text-navy-800 hover:bg-sky-50"
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void answer(null)}
            className="text-xs font-semibold text-text-muted hover:text-navy-800"
          >
            Tidak terlihat
          </button>
        </FrostedGlassCard>
      ) : score ? (
        <ScreeningResultCard
          title="Hasil Indikatif Skrining Warna"
          status={
            !score.controlPassed
              ? 'monitor'
              : score.outcome === 'no_indication'
                ? 'normal'
                : 'consult'
          }
          reliability={score.controlPassed ? 'high' : 'low'}
          reliabilityNote={`Plat kontrol: ${score.controlCorrect}/${score.controlTotal}`}
          metrics={[
            { label: 'Skor Total', value: `${score.testCorrect}/${score.testTotal}`, sublabel: 'Plat uji' },
            { label: 'Protan / Deutan', value: `${score.protanCorrect}/${score.protanTotal} · ${score.deutanCorrect}/${score.deutanTotal}`, sublabel: 'Merah · Hijau' },
            { label: 'Tritan', value: `${score.tritanCorrect}/${score.tritanTotal}`, sublabel: 'Biru-Kuning' },
          ]}
          chart={
            <BarComparisonChart
              title="Akurasi Per Sumbu Warna"
              items={[
                { label: 'Plat Kontrol', value: score.controlCorrect, maxValue: score.controlTotal, valueText: `${score.controlCorrect}/${score.controlTotal}`, colorClass: 'bg-navy-800' },
                { label: 'Sumbu Protan (Merah)', value: score.protanCorrect, maxValue: score.protanTotal, valueText: `${score.protanCorrect}/${score.protanTotal}`, colorClass: 'bg-rose-600' },
                { label: 'Sumbu Deutan (Hijau)', value: score.deutanCorrect, maxValue: score.deutanTotal, valueText: `${score.deutanCorrect}/${score.deutanTotal}`, colorClass: 'bg-emerald-600' },
                { label: 'Sumbu Tritan (Biru-Kuning)', value: score.tritanCorrect, maxValue: score.tritanTotal, valueText: `${score.tritanCorrect}/${score.tritanTotal}`, colorClass: 'bg-sky-600' },
              ]}
            />
          }
          interpretation={
            !score.controlPassed
              ? 'Plat kontrol tidak terbaca benar sehingga hasil tidak disimpan. Naikkan kecerahan layar dan matikan filter warna lalu ulangi.'
              : score.outcome === 'no_indication'
                ? 'Tidak ada indikasi gangguan persepsi warna pada skrining 12 plat ini. Hasil bukan jaminan klinis.'
                : 'Ada indikasi perbedaan persepsi warna pada sebagian sumbu. Disarankan pemeriksaan buku Ishihara/anomaloskop di dokter mata.'
          }
          whenToSeeDoctor="Untuk tes resmi pendidikan/pekerjaan atau keluhan perubahan warna mendadak, periksakan ke dokter spesialis mata."
          shareableSummary={
            score.controlPassed
              ? `Skrining Warna 12-Plat (Non-Ishihara): ${score.testCorrect}/${score.testTotal} benar (Protan ${score.protanCorrect}/${score.protanTotal}, Deutan ${score.deutanCorrect}/${score.deutanTotal}, Tritan ${score.tritanCorrect}/${score.tritanTotal}).`
              : undefined
          }
          saving={saving}
          saveError={!score.controlPassed ? 'Tidak disimpan.' : saveError}
          onRetrySave={score.controlPassed ? () => void persistScore(score, seed) : undefined}
          onRetake={start}
        />
      ) : null}

      {history.length > 0 ? (
        <FrostedGlassCard padding="p-5" className="space-y-2">
          <h3 className="text-sm font-bold text-navy-800">Riwayat Skrining Warna</h3>
          {history.slice(0, 5).map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between border-b border-slate-100 py-2 text-xs last:border-0"
            >
              <div>
                <p className="font-semibold text-navy-800">
                  {item.result.screen_outcome === 'possible_indication'
                    ? 'Kemungkinan perbedaan persepsi warna'
                    : 'Tidak ada indikasi'}{' '}
                  ({String(item.result.plates_correct ?? '-')}/{String(item.result.plates_total ?? '-')})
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
