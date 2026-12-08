'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import { deleteHeartRateRecord, loadHeartRateRecords, saveManualHeartRate, type HeartRateRecord } from '@/data/measurements/heart-rate-client';
import { ANDROID_APK_URL } from '@/data/distribution/android-apk-url';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';
import { SaveToSoapButton } from '@/presentation/soap/save-to-soap-button';

export interface HeartRateLockedViewProps {
  apkDownloadUrl?: string;
}

export function classifyRestingBpm(bpm: number): {
  label: string;
  tone: 'warning' | 'normal';
} {
  if (bpm < 60) {
    return { label: 'Di bawah rentang dewasa umum', tone: 'warning' };
  }
  if (bpm > 100) {
    return { label: 'Di atas rentang dewasa umum', tone: 'warning' };
  }
  return { label: 'Dalam rentang dewasa umum', tone: 'normal' };
}

export function HeartRateLockedView({
  apkDownloadUrl = ANDROID_APK_URL ?? undefined,
}: HeartRateLockedViewProps) {
  const [manualInput, setManualInput] = useState('');
  const [savedBpm, setSavedBpm] = useState<number | null>(null);
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HeartRateRecord[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadHistory = async () => {
    try {
      setHistory(await loadHeartRateRecords());
      setHistoryError(null);
      setHistoryLoaded(true);
    } catch (cause) {
      setHistoryError(cause instanceof Error ? cause.message : 'Riwayat BPM belum dapat dimuat.');
      setHistoryLoaded(true);
    }
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(manualInput.trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 30 || parsed > 240) {
      setError('Masukkan angka BPM valid antara 30 hingga 240.');
      setSavedBpm(null);
      setSavedRecordId(null);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveManualHeartRate(parsed);
      setSavedBpm(parsed);
      setManualInput('');
      const records = await loadHeartRateRecords();
      setHistory(records);
      setHistoryError(null);
      setHistoryLoaded(true);
      setSavedRecordId(records[0]?.id ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Nilai tidak dapat disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = async (id: string) => {
    try {
      await deleteHeartRateRecord(id);
      setHistory((records) => records.filter((record) => record.id !== id));
    } catch {
      setHistoryError('Catatan belum dapat dihapus. Coba lagi.');
    }
  };

  const classification = savedBpm !== null ? classifyRestingBpm(savedBpm) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <FrostedGlassCard
        padding="p-6 sm:p-8"
        className="border border-sky-200/80 shadow-xl"
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-start gap-4">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200"
              aria-hidden="true"
            >
              <svg
                className="h-7 w-7"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800 border border-amber-200">
                <span>Terkunci di Versi Web</span>
              </div>
              <h1 className="text-2xl font-extrabold text-navy-800 tracking-tight">
                Deteksi Detak Jantung (Contact PPG)
              </h1>
              <p className="text-sm text-text-body leading-relaxed">
                Pengukuran contact PPG memerlukan kamera belakang, flash, dan aliran citra
                yang stabil. Jalur pengukuran aplikasi saat ini tersedia di Android; browser
                belum menyediakan pipeline perangkat yang konsisten dan tervalidasi.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-sky-50/80 border border-sky-200/80 p-4 text-xs text-navy-800 space-y-1.5">
            <p className="font-bold">Kenapa dikunci di browser Web?</p>
            <p className="text-text-muted leading-relaxed">
              Dukungan torch, eksposur, frame rate, dan lifecycle kamera berbeda antar browser
              dan perangkat. Karena akurasi jalur browser belum divalidasi, halaman ini hanya
              menampilkan riwayat dan menerima catatan manual. Pengukuran kamera tersedia di
              aplikasi Android dengan hasil skrining yang tidak menggantikan EKG.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <LockedFeatureTrigger
              compact
              title="Ukur Detak Jantung dengan Kamera (PPG)"
              buttonLabel="Ukur dengan Kamera (PPG)"
              description="Pengukuran contact PPG membutuhkan kamera belakang, flash/torch, dan frame rate stabil dari perangkat Android melalui aplikasi Flutter BantuSehat."
              highlights={[
                'Akses kamera belakang + flash real-time',
                'Pipeline sinyal PPG tervalidasi di Android',
                'Di Web, Anda tetap dapat mencatat BPM manual di bawah',
              ]}
              apkDownloadUrl={apkDownloadUrl}
            />
            {apkDownloadUrl ? (
              <a
                href={apkDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-navy-800 px-5 py-3.5 text-sm font-bold text-white shadow-md hover:bg-navy-700 transition-colors"
              >
                <span>Unduh Aplikasi Android BantuSehat (APK)</span>
              </a>
            ) : (
              <div className="max-w-lg text-sm text-text-muted">
                <p>APK belum tersedia untuk diunduh dari situs ini.</p>
                <p className="mt-1">Jika aplikasi sudah terpasang, buka BantuSehat di Android → Beranda → Detak jantung. Catatan BPM manual tetap bisa dibuat dari web.</p>
              </div>
            )}
            <Link
              href="/app/chat"
              className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-navy-800 hover:bg-slate-50 transition-colors"
            >
              Kembali ke Chat AI
            </Link>
          </div>
        </div>
      </FrostedGlassCard>

      <FrostedGlassCard padding="p-6" className="border border-sky-100">
        <h2 className="text-base font-bold text-navy-800">
          Sudah Ukur dengan Oximeter atau Smartwatch?
        </h2>
        <p className="text-xs text-text-muted mt-1">
          Anda tetap dapat memasukkan angka detak jantung istirahat secara manual untuk
          dikonsultasikan ke Dokter AI.
        </p>

        <form onSubmit={handleSaveManual} className="mt-4 flex flex-col sm:flex-row gap-3">
          <input
            type="number"
            min={30}
            max={240}
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Contoh: 76 BPM"
            aria-label="Detak jantung manual (BPM)"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-navy-800 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Menyimpan…' : 'Simpan catatan BPM'}
          </button>
        </form>

        {error && (
          <p role="alert" className="mt-3 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}

        {savedBpm !== null && classification && (
          <div className="mt-4 rounded-2xl border border-sky-200 bg-white p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-2xl font-extrabold text-navy-800">
                {savedBpm} BPM
              </span>
              <span
                className={`rounded-lg px-3 py-1 text-xs font-bold ${
                  classification.tone === 'normal'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {classification.label}
              </span>
            </div>
            <p className="text-[11px] text-text-muted">
              Nilai ini berasal dari input manual, bukan kamera aplikasi. Rentang umum
              bukan diagnosis dan dapat dipengaruhi usia, aktivitas, kondisi, obat, serta
              gejala. Nilai ini tidak menggantikan EKG atau tenaga medis.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {savedRecordId && (
                <SaveToSoapButton
                  sources={{ measurement_record_ids: [savedRecordId] }}
                  label="Simpan ke SOAP"
                  variant="secondary"
                  className="!py-2 !text-xs"
                />
              )}
              <Link
                href={`/app/chat?prompt=${encodeURIComponent(
                  `Halo Dokter AI, detak jantung istirahat saya tercatat ${savedBpm} BPM (${classification.label}). Mohon evaluasi apakah ini normal.`,
                )}`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 hover:underline"
              >
                Konsultasikan hasil {savedBpm} BPM ke Dokter AI →
              </Link>
            </div>
          </div>
        )}
      </FrostedGlassCard>

      <FrostedGlassCard padding="p-6" className="border border-sky-100">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-navy-800">Riwayat detak jantung</h2>
            <p className="mt-1 text-xs text-text-muted">Catatan akun ini, termasuk hasil yang disinkronkan dari Android.</p>
          </div>
          <button type="button" onClick={() => void loadHistory()} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-navy-800 hover:bg-slate-50">Muat ulang</button>
        </div>
        {historyError && <p role="alert" className="mt-4 text-sm text-rose-700">{historyError}</p>}
        {!historyLoaded && !historyError && <p className="mt-4 text-sm text-text-muted">Pilih muat ulang untuk membuka riwayat akun Anda.</p>}
        {historyLoaded && !historyError && history.length === 0 && <p className="mt-4 text-sm text-text-muted">Belum ada catatan pengukuran.</p>}
        <ul className="mt-3 divide-y divide-slate-100">
          {history.map((record) => (
            <li key={record.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="font-bold text-navy-800">{record.result.bpm} BPM <span className="text-xs font-medium text-text-muted">· {record.source_type === 'manual' ? 'Manual' : 'Kamera PPG'}</span></p>
                <time className="text-xs text-text-muted" dateTime={record.measured_at}>{new Date(record.measured_at).toLocaleString('id-ID')}</time>
              </div>
              <button type="button" onClick={() => void deleteRecord(record.id)} aria-label={`Hapus catatan ${record.result.bpm} BPM`} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700">Hapus</button>
            </li>
          ))}
        </ul>
      </FrostedGlassCard>
    </div>
  );
}
