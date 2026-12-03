'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';

/** Count-to-10 fetal movement tracker (Buku KIA Kemenkes: <10 gerakan/2 jam -> periksa segera). */
export function FetalMovementCounterScreen() {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [kicks, setKicks] = useState<number[]>([]);
  const [done, setDone] = useState(false);

  const startSession = () => {
    setStartedAt(Date.now());
    setKicks([]);
    setDone(false);
  };

  const recordKick = () => {
    if (!startedAt) startSession();
    const next = [...kicks, Date.now()];
    setKicks(next);
    if (next.length >= 10) setDone(true);
  };

  const elapsedMin = startedAt ? Math.max(1, Math.round((Date.now() - startedAt) / 60000)) : 0;
  const reached10 = kicks.length >= 10;
  const status = reached10 ? 'normal' : done ? 'consult' : 'monitor';

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Hitung Gerakan Janin (Count-to-10)</h1>
          <p className="text-sm text-text-muted">
            Berdasarkan Buku KIA Kemenkes (trimester ke-3): idealnya tercapai minimal 10 gerakan dalam 2 jam saat ibu rileks/miring kiri.
          </p>
        </div>
        <Link href="/app/deteksi-dini" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy-800">
          Kembali
        </Link>
      </div>

      <FrostedGlassCard className="space-y-4 p-6 text-center">
        <p className="text-4xl font-extrabold text-sky-700">{kicks.length} / 10</p>
        <p className="text-sm text-text-muted">
          {startedAt ? `Durasi berjalan: ±${elapsedMin} menit` : 'Tekan tombol di bawah setiap kali janin terasa bergerak.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={recordKick}
            disabled={done}
            className="rounded-2xl bg-sky-600 px-8 py-4 text-base font-bold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            Catat 1 Gerakan Janin
          </button>
          {startedAt && !done ? (
            <button
              type="button"
              onClick={() => setDone(true)}
              className="rounded-2xl border border-slate-300 bg-white px-5 py-4 text-sm font-semibold text-navy-800"
            >
              Selesaikan Sesi
            </button>
          ) : null}
        </div>
      </FrostedGlassCard>

      {done ? (
        <ScreeningResultCard
          title={reached10 ? 'Target 10 Gerakan Tercapai' : 'Gerakan Kurang dari 10'}
          status={status}
          reliability="high"
          metrics={[
            { label: 'Jumlah Gerakan', value: `${kicks.length}×` },
            { label: 'Durasi', value: `${elapsedMin} mnt` },
          ]}
          interpretation={
            reached10
              ? `Tercapai 10 gerakan dalam ±${elapsedMin} menit (di bawah batas 2 jam). Tetap pantau pola gerakan harian janin.`
              : `Tercatat ${kicks.length} gerakan dalam ${elapsedMin} menit. Bila dalam 2 jam gerakan kurang dari 10 atau terasa jauh berkurang dari biasanya, segera periksa ke bidan/dokter/IGD.`
          }
          whenToSeeDoctor="Segera ke bidan, Puskesmas, atau IGD bila gerakan janin <10 kali dalam 2 jam atau tidak terasa bergerak sama sekali."
          shareableSummary={`Hitung Gerakan Janin: ${kicks.length} gerakan dalam ${elapsedMin} menit.`}
          onRetake={startSession}
        />
      ) : null}
    </main>
  );
}
