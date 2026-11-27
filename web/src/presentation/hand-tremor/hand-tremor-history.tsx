'use client';

import { useState } from 'react';
import { CSRF_HEADER } from '@/core/security/csrf';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

interface TremorRecord {
  id: string;
  measured_at: string;
  result: { rms_acceleration_m_s2?: number; dominant_frequency_hz?: number; sample_count?: number };
  metadata?: { mean_sample_hz?: number };
}

export function HandTremorHistory() {
  const [records, setRecords] = useState<TremorRecord[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadHistory = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch('/api/healty/measurements?instrument_id=hand_tremor&limit=30', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('Riwayat tidak dapat dimuat. Pastikan Anda masuk dan koneksi tersedia.');
      const body = (await response.json()) as { records?: TremorRecord[] };
      setRecords(Array.isArray(body.records) ? body.records : []);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Riwayat tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  };

  const removeRecord = async (id: string) => {
    try {
      const response = await fetch(`/api/healty/measurements/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { [CSRF_HEADER]: '1' },
      });
      if (!response.ok) throw new Error();
      setRecords((items) => (items ?? []).filter((record) => record.id !== id));
    } catch {
      setMessage('Catatan belum dapat dihapus. Coba lagi.');
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <FrostedGlassCard padding="p-5 sm:p-7" className="border border-sky-200/80">
        <p className="text-xs font-bold uppercase tracking-wider text-sky-700">Sensor Android · eksploratif</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-800">Gerakan tangan</h1>
        <p className="mt-2 text-sm leading-relaxed text-text-body">
          Pengambilan data memakai akselerometer di aplikasi Android. Halaman web ini menampilkan dan mengelola riwayat yang tersimpan pada akun Anda; browser tidak menjalankan pengukuran sensor yang setara. Ringkasan sinyal bukan diagnosis.
        </p>
        <button type="button" onClick={loadHistory} disabled={loading} className="mt-5 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          {loading ? 'Memuat riwayat…' : 'Muat riwayat pengukuran'}
        </button>
      </FrostedGlassCard>

      {message ? <p role="alert" className="text-sm text-rose-700">{message}</p> : null}
      {records ? records.length === 0 ? (
        <FrostedGlassCard padding="p-5"><p className="text-sm text-text-muted">Belum ada riwayat sensor gerakan.</p></FrostedGlassCard>
      ) : records.map((record) => (
        <FrostedGlassCard key={record.id} padding="p-4 sm:p-5" className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-bold text-navy-800">{new Date(record.measured_at).toLocaleString('id-ID')}</p>
            <p className="mt-1 text-sm text-text-body">RMS {record.result.rms_acceleration_m_s2?.toFixed(3) ?? '—'} m/s² · frekuensi dominan {record.result.dominant_frequency_hz?.toFixed(1) ?? '—'} Hz</p>
            <p className="mt-1 text-xs text-text-muted">{record.result.sample_count ?? '—'} sampel · eksploratif, bukan penilaian klinis</p>
          </div>
          <button type="button" onClick={() => removeRecord(record.id)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Hapus catatan</button>
        </FrostedGlassCard>
      )) : null}
    </div>
  );
}
