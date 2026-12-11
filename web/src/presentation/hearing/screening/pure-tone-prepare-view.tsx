'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';
import type { StereoCheckState } from '../hearing-screening-helpers';
import type { PlayToneFn } from './hearing-types';

interface Props {
  playingTone: boolean;
  playTone: PlayToneFn;
  stereoCheck: StereoCheckState;
  setStereoCheck: (value: StereoCheckState) => void;
  headphoneConfirmed: boolean;
  setHeadphoneConfirmed: (value: boolean) => void;
  quietRoomConfirmed: boolean;
  setQuietRoomConfirmed: (value: boolean) => void;
  startHwTest: () => void;
}

export function PureTonePrepareView({
  playingTone,
  playTone,
  stereoCheck,
  setStereoCheck,
  headphoneConfirmed,
  setHeadphoneConfirmed,
  quietRoomConfirmed,
  setQuietRoomConfirmed,
  startHwTest,
}: Props) {
  return (
      <div className="space-y-4">
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <div>
            <h1 className="text-xl font-bold text-navy-800">
              Skrining Pendengaran Pure-Tone (Indikatif)
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-text-muted">
              Menggunakan protokol Modified Hughson-Westlake (250–8000 Hz, 7 level relatif logaritmik,
              catch trial hening) dengan earphone/headphone. Tidak terkalibrasi (bukan dB HL),
              bukan audiometri klinis, dan bukan alat diagnosis.
            </p>
          </div>
          <LockedFeatureTrigger
            compact
            title="Mode Kalibrasi Audiometri Native (AudioTrack 44.1kHz)"
            buttonLabel="Mode Kalibrasi Native"
            description="Generasi nada murni 44.1kHz stereo dan pink-noise terkalibrasi lewat Android AudioTrack native hanya tersedia di aplikasi Flutter BantuSehat."
            highlights={[
              'Routing stereo kiri/kanan tingkat OS Android (AudioTrack)',
              'Di Web, tetap tersedia uji Web Audio indikatif di bawah',
            ]}
          />
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs font-medium text-amber-900">
            Keamanan volume: atur volume perangkat sekitar 40–50% sebelum mulai. Lepas earphone bila tidak nyaman.
          </div>
          <div className="space-y-2 rounded-xl border border-sky-200/80 bg-slate-50/70 p-4">
            <p className="text-xs font-bold text-navy-800">1. Verifikasi Stereo Kiri / Kanan</p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={playingTone}
                onClick={() => playTone(1000, 'right', 0.14, 0.7)}
                className="rounded-xl border border-sky-600 bg-white px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-60"
              >
                {playingTone ? 'Memutar Nada Kanan...' : 'Uji Stereo Telinga Kanan (1000 Hz)'}
              </button>
              {(
                [
                  ['right_ok', 'Terdengar di Kanan'],
                  ['reversed', 'Di Kiri (Terbalik)'],
                  ['both_ears', 'Kedua Telinga (Mono)'],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStereoCheck(val)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    stereoCheck === val
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 bg-white text-navy-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {stereoCheck === 'reversed' ? (
              <p className="text-xs font-medium text-amber-700">
                Posisi earphone tampak tertukar kiri/kanan. Tukar sisi sebelum melanjutkan.
              </p>
            ) : null}
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2.5 text-sm text-navy-800">
              <input
                type="checkbox"
                checked={headphoneConfirmed}
                onChange={(e) => setHeadphoneConfirmed(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Saya memakai earphone/headphone kiri &amp; kanan dengan benar</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-navy-800">
              <input
                type="checkbox"
                checked={quietRoomConfirmed}
                onChange={(e) => setQuietRoomConfirmed(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Saya berada di ruangan yang relatif tenang</span>
            </label>
          </div>
        </FrostedGlassCard>

        <button
          type="button"
          disabled={!headphoneConfirmed || !quietRoomConfirmed}
          onClick={startHwTest}
          className="w-full rounded-2xl bg-sky-600 px-5 py-3.5 text-sm font-bold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-50"
        >
          Mulai Skrining Telinga Kanan
        </button>
      </div>
  );
}
