'use client';

import { useRef, useState } from 'react';
import { CSRF_HEADER } from '@/core/security/csrf';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

const FREQUENCIES_HZ = [250, 500, 1000, 2000, 4000, 6000, 8000] as const;
const TINNITUS_PITCH_PRESETS_HZ = [500, 1000, 2000, 3000, 4000, 6000, 8000, 10000] as const;
const RELATIVE_LEVELS = [
  { label: 'Pelan', gain: 0.04 },
  { label: 'Sedang', gain: 0.11 },
  { label: 'Jelas', gain: 0.22 },
] as const;

function createMeasurementId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tin_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

type Ear = 'right' | 'left';

interface HearingRecordItem {
  id: string;
  measured_at: string;
  result: {
    right_heard_hz?: number[];
    left_heard_hz?: number[];
    calibrated?: boolean;
  };
}

export function HearingScreeningScreen() {
  const [headphoneConfirmed, setHeadphoneConfirmed] = useState(false);
  const [quietRoomConfirmed, setQuietRoomConfirmed] = useState(false);
  const [started, setStarted] = useState(false);
  const [ear, setEar] = useState<Ear | 'done'>('right');
  const [freqIdx, setFreqIdx] = useState(0);
  const [levelIdx, setLevelIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const [rightHeardHz, setRightHeardHz] = useState<number[]>([]);
  const [leftHeardHz, setLeftHeardHz] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [history, setHistory] = useState<HearingRecordItem[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);

  // Tinnitus screening state
  const [hasTinnitus, setHasTinnitus] = useState(false);
  const [tinnitusPitchHz, setTinnitusPitchHz] = useState<number>(4000);
  const [tinnitusEar, setTinnitusEar] = useState<'right' | 'left' | 'both'>('both');
  const [thiScore, setThiScore] = useState(0);
  const [tinnitusSaving, setTinnitusSaving] = useState(false);
  const [tinnitusStatus, setTinnitusStatus] = useState<string | null>(null);

  const playTinnitusTone = () => {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(tinnitusPitchHz, ctx.currentTime);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.9);
  };

  const saveTinnitus = async () => {
    setTinnitusSaving(true);
    setTinnitusStatus(null);
    try {
      const response = await fetch('/api/healty/measurements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER]: '1',
        },
        body: JSON.stringify({
          id: createMeasurementId(),
          instrument_id: 'tinnitus_screening',
          source_type: 'tinnitus_matching',
          measured_at: new Date().toISOString(),
          protocol_version: 'tinnitus-non-diagnostic-0.1',
          algorithm_version: 'tinnitus-screen-0.1',
          quality_status: 'indicative',
          result: {
            has_tinnitus: hasTinnitus,
            ...(hasTinnitus
              ? {
                  matched_hz: tinnitusPitchHz,
                  ear_side: tinnitusEar,
                  thi_score: thiScore,
                }
              : {}),
          },
          metadata: { platform: 'web', calibrated: false },
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail ?? 'Gagal menyimpan hasil tinnitus.');
      }
      setTinnitusStatus('Hasil skrining tinnitus tersimpan.');
    } catch (err) {
      setTinnitusStatus(err instanceof Error ? err.message : 'Gagal menyimpan hasil tinnitus.');
    } finally {
      setTinnitusSaving(false);
    }
  };

  const loadHistory = async () => {
    setHistoryError(null);
    try {
      const response = await fetch('/api/healty/measurements?instrument_id=hearing_screening');
      if (!response.ok) throw new Error('Riwayat skrining pendengaran belum dapat dimuat.');
      const data = await response.json();
      setHistory(Array.isArray(data.records) ? data.records : []);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Gagal memuat riwayat.');
    }
  };

  const playCurrentTone = () => {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const hz = FREQUENCIES_HZ[freqIdx] ?? 1000;
    const targetGain = RELATIVE_LEVELS[levelIdx]?.gain ?? 0.04;
    const now = ctx.currentTime;
    const durationSec = 0.8;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(targetGain, now + 0.03);
    gain.gain.setValueAtTime(targetGain, now + durationSec - 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(ear === 'right' ? 1 : -1, now);
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      osc.connect(gain);
      gain.connect(ctx.destination);
    }

    setPlaying(true);
    osc.start(now);
    osc.stop(now + durationSec);
    osc.onended = () => setPlaying(false);
  };

  const startTest = () => {
    setStarted(true);
    setEar('right');
    setFreqIdx(0);
    setLevelIdx(0);
    setRightHeardHz([]);
    setLeftHeardHz([]);
    setSaveError(null);
  };

  const saveResult = async (finalRight: number[], finalLeft: number[]) => {
    setSaving(true);
    setSaveError(null);
    try {
      const response = await fetch('/api/healty/measurements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER]: '1',
        },
        body: JSON.stringify({
          id: crypto.randomUUID(),
          instrument_id: 'hearing_screening',
          source_type: 'pure_tone_response',
          measured_at: new Date().toISOString(),
          protocol_version: 'pure-tone-uncalibrated-0.1',
          algorithm_version: 'hearing-screen-0.1',
          quality_status: 'indicative',
          result: {
            right_heard_hz: finalRight,
            left_heard_hz: finalLeft,
            calibrated: false,
          },
          metadata: {
            platform: 'web',
            headphone_confirmed: headphoneConfirmed,
            quiet_room_confirmed: quietRoomConfirmed,
          },
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail ?? 'Gagal menyimpan hasil skrining pendengaran.');
      }
      await loadHistory();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Gagal menyimpan hasil skrining.');
    } finally {
      setSaving(false);
    }
  };

  const advance = async (nextRight: number[], nextLeft: number[]) => {
    if (freqIdx + 1 < FREQUENCIES_HZ.length) {
      setFreqIdx(freqIdx + 1);
      setLevelIdx(0);
      return;
    }
    if (ear === 'right') {
      setEar('left');
      setFreqIdx(0);
      setLevelIdx(0);
      return;
    }
    setEar('done');
    await saveResult(nextRight, nextLeft);
  };

  const recordResponse = async (heard: boolean) => {
    const hz = FREQUENCIES_HZ[freqIdx] ?? 1000;
    let nextRight = rightHeardHz;
    let nextLeft = leftHeardHz;
    if (heard) {
      if (ear === 'right' && !rightHeardHz.includes(hz)) {
        nextRight = [...rightHeardHz, hz];
        setRightHeardHz(nextRight);
      } else if (ear === 'left' && !leftHeardHz.includes(hz)) {
        nextLeft = [...leftHeardHz, hz];
        setLeftHeardHz(nextLeft);
      }
      await advance(nextRight, nextLeft);
    } else if (levelIdx + 1 < RELATIVE_LEVELS.length) {
      setLevelIdx(levelIdx + 1);
    } else {
      await advance(nextRight, nextLeft);
    }
  };

  const deleteHistoryItem = async (recordId: string) => {
    try {
      const response = await fetch(`/api/healty/measurements/${recordId}`, {
        method: 'DELETE',
        headers: { [CSRF_HEADER]: '1' },
      });
      if (response.ok) {
        setHistory((prev) => (prev ? prev.filter((item) => item.id !== recordId) : prev));
      }
    } catch {
      setHistoryError('Gagal menghapus riwayat.');
    }
  };

  const totalHeard = rightHeardHz.length + leftHeardHz.length;

  return (
    <div className="max-w-3xl mx-auto space-y-5 py-4">
      <FrostedGlassCard className="p-5 space-y-3">
        <h1 className="text-xl font-bold text-navy-800">Skrining Pendengaran Pure-Tone (Indikatif)</h1>
        <p className="text-sm text-text-muted leading-relaxed">
          Menggunakan earphone/headphone untuk memeriksa apakah nada 500–4000 Hz terdengar pada level
          relatif aman. Tidak terkalibrasi (bukan dB HL), bukan audiometri klinis, dan bukan alat
          diagnosis.
        </p>
        <p className="text-xs text-navy-800 font-medium">
          Keamanan volume: atur volume perangkat sekitar 40–50% sebelum mulai. Lepas earphone bila tidak nyaman.
        </p>
        <div className="space-y-2 pt-1">
          <label className="flex items-center gap-2.5 text-sm text-navy-800">
            <input
              type="checkbox"
              checked={headphoneConfirmed}
              disabled={started}
              onChange={(e) => setHeadphoneConfirmed(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Saya memakai earphone/headphone kiri &amp; kanan dengan benar</span>
          </label>
          <label className="flex items-center gap-2.5 text-sm text-navy-800">
            <input
              type="checkbox"
              checked={quietRoomConfirmed}
              disabled={started}
              onChange={(e) => setQuietRoomConfirmed(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Saya berada di ruangan yang relatif tenang</span>
          </label>
        </div>
      </FrostedGlassCard>

      {!started ? (
        <button
          type="button"
          disabled={!headphoneConfirmed || !quietRoomConfirmed}
          onClick={startTest}
          className="px-5 py-3 rounded-2xl bg-sky-600 text-white font-semibold text-sm hover:bg-sky-700 disabled:opacity-50 transition"
        >
          Mulai Skrining Telinga Kanan
        </button>
      ) : ear !== 'done' ? (
        <FrostedGlassCard className="p-5 space-y-4 text-center">
          <h2 className="text-base font-bold text-navy-800">
            {ear === 'right' ? 'Langkah 1/2 · Telinga Kanan' : 'Langkah 2/2 · Telinga Kiri'}
          </h2>
          <p className="text-sm text-text-muted">
            Frekuensi {FREQUENCIES_HZ[freqIdx]} Hz · Level relatif: {RELATIVE_LEVELS[levelIdx]?.label ?? 'Pelan'} ({levelIdx + 1}/3)
          </p>
          <div>
            <button
              type="button"
              disabled={playing}
              onClick={playCurrentTone}
              className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-60 transition"
            >
              {playing ? 'Memutar Nada...' : `Putar Nada ${FREQUENCIES_HZ[freqIdx]} Hz`}
            </button>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => recordResponse(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-navy-800 hover:bg-slate-50"
            >
              Tidak Terdengar
            </button>
            <button
              type="button"
              onClick={() => recordResponse(true)}
              className="px-4 py-2.5 rounded-xl bg-navy-800 text-white text-xs font-semibold hover:bg-navy-900"
            >
              Terdengar
            </button>
          </div>
        </FrostedGlassCard>
      ) : (
        <FrostedGlassCard className="p-5 space-y-3">
          <h2 className="text-base font-bold text-navy-800">Hasil Indikatif Skrining Pendengaran</h2>
          <p className="text-sm text-navy-800 leading-relaxed">
            {totalHeard === 8
              ? 'Semua nada uji (500–4000 Hz) pada kedua telinga terdengar pada level relatif aman. Ini bukan audiometri terkalibrasi.'
              : `Terdengar ${totalHeard}/8 frekuensi pada level relatif aman. Jika Anda merasa pendengaran menurun, konsultasikan ke THT/audiologi.`}
          </p>
          <p className="text-xs text-text-muted">
            Telinga kanan: {rightHeardHz.length ? `${rightHeardHz.join(', ')} Hz` : 'tidak ada'} · Telinga kiri:{' '}
            {leftHeardHz.length ? `${leftHeardHz.join(', ')} Hz` : 'tidak ada'}
          </p>
          <p className="text-xs text-text-muted">
            {saving ? 'Menyimpan hasil...' : saveError ?? 'Tersimpan ke riwayat pengukuran akun.'}
          </p>
          <button
            type="button"
            onClick={startTest}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-navy-800 hover:bg-slate-50"
          >
            Ulangi Skrining
          </button>
        </FrostedGlassCard>
      )}

      <FrostedGlassCard className="p-5 space-y-3">
        <h2 className="text-base font-bold text-navy-800">Skrining Tinnitus &amp; THI Singkat</h2>
        <label className="flex items-center gap-2 text-sm text-navy-800">
          <input
            type="checkbox"
            checked={hasTinnitus}
            onChange={(e) => setHasTinnitus(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Mengalami telinga berdenging (tinnitus)</span>
        </label>
        {hasTinnitus ? (
          <div className="space-y-3 pt-1">
            <p className="text-xs text-text-muted">
              Frekuensi nada mirip dengingan: {tinnitusPitchHz} Hz
            </p>
            <div className="flex flex-wrap gap-1.5">
              {TINNITUS_PITCH_PRESETS_HZ.map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => setTinnitusPitchHz(hz)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                    tinnitusPitchHz === hz
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-navy-800 border-slate-200'
                  }`}
                >
                  {hz} Hz
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {(['right', 'left', 'both'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setTinnitusEar(side)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                    tinnitusEar === side
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-navy-800 border-slate-200'
                  }`}
                >
                  {side === 'right' ? 'Kanan' : side === 'left' ? 'Kiri' : 'Keduanya'}
                </button>
              ))}
              <button
                type="button"
                onClick={playTinnitusTone}
                className="px-3 py-1 rounded-lg border border-sky-600 text-xs font-semibold text-sky-700"
              >
                Putar Nada Pembanding
              </button>
            </div>
            <label className="block text-xs text-text-muted">
              Skor gangguan harian (THI singkat, 0–24): {thiScore}
              <input
                type="range"
                min={0}
                max={24}
                step={2}
                value={thiScore}
                onChange={(e) => setThiScore(Number(e.target.value))}
                className="mt-1 w-full"
              />
            </label>
          </div>
        ) : null}
        <button
          type="button"
          disabled={tinnitusSaving}
          onClick={saveTinnitus}
          className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold disabled:opacity-50"
        >
          Simpan Skrining Tinnitus
        </button>
        {tinnitusStatus ? <p className="text-xs text-text-muted">{tinnitusStatus}</p> : null}
      </FrostedGlassCard>

      <FrostedGlassCard className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy-800">Riwayat Skrining Pendengaran</h2>
          <button
            type="button"
            onClick={loadHistory}
            className="text-xs font-semibold text-sky-700 hover:underline"
          >
            Muat riwayat
          </button>
        </div>
        {historyError ? <p className="text-xs text-rose-600">{historyError}</p> : null}
        {history == null ? (
          <p className="text-xs text-text-muted">Klik &ldquo;Muat riwayat&rdquo; untuk melihat hasil tersimpan.</p>
        ) : history.length === 0 ? (
          <p className="text-xs text-text-muted">Belum ada riwayat skrining pendengaran.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {history.slice(0, 5).map((item) => (
              <li key={item.id} className="py-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-navy-800">
                    Kanan: {item.result.right_heard_hz?.length ?? 0}/7 · Kiri:{' '}
                    {item.result.left_heard_hz?.length ?? 0}/7 frekuensi
                  </p>
                  <p className="text-xs text-text-muted">{item.measured_at.slice(0, 16).replace('T', ' ')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteHistoryItem(item.id)}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        )}
      </FrostedGlassCard>
    </div>
  );
}
