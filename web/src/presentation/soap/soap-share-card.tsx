'use client';

import { useEffect, useState } from 'react';
import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { getSoapShareStatus, revokeSoapShare } from '@/composition/soap';
import type { SoapShareOptions } from '@/domain/entities/soap';
import { SoapBundleSharePicker } from './soap-bundle-share-picker';

const DEFAULT_OPTIONS: SoapShareOptions = {
  include_address: false,
  include_phone: false,
  include_emergency_contact: false,
  include_nik: false,
};

const PHOTO_CHOICES = [
  { hours: -1, label: 'Tanpa batas (selama QR aktif)' },
  { hours: 1, label: 'Hilang setelah 1 jam' },
  { hours: 24, label: 'Hilang setelah 24 jam' },
  { hours: 168, label: 'Hilang setelah 7 hari' },
  { hours: 0, label: 'Jangan sertakan foto' },
] as const;

export function SoapShareCard({ recordId }: { recordId: string }) {
  const [isPicking, setIsPicking] = useState(false);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [options, setOptions] = useState<SoapShareOptions>(DEFAULT_OPTIONS);

  useEffect(() => {
    let mounted = true;
    getSoapShareStatus(recordId)
      .then((result) => { if (mounted) setActive(result.active); })
      .catch((cause) => { if (mounted) setError(cause instanceof Error ? cause.message : 'Status akses gagal dimuat.'); });
    return () => { mounted = false; };
  }, [recordId]);

  async function revoke() {
    setBusy(true);
    setError('');
    try {
      await revokeSoapShare(recordId);
      setActive(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mencabut tautan.');
    } finally {
      setBusy(false);
    }
  }

  const toggle = (key: keyof SoapShareOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section className="soap-share rounded-2xl border border-teal-200 bg-teal-50 p-5 space-y-3">
      <h3 className="font-bold text-slate-900">Bagikan catatan</h3>
      <p className="text-sm text-slate-700">
        Pilih catatan yang ingin dibagikan, lalu QR dibuat. Siapa pun yang memiliki tautan atau QR ini bisa melihat catatan yang dipilih sampai Anda mencabut aksesnya. Secara bawaan, yang terlihat adalah catatan dan identitas dasar (nama, usia, jenis kelamin). Salinan yang sudah disimpan dokter tetap ada meski akses dicabut.
      </p>

      {!isPicking && (
        <fieldset className="space-y-2 rounded-xl border border-teal-200 bg-white p-3 text-sm text-slate-800">
          <legend className="px-1 font-semibold text-slate-900">Data tambahan yang ikut dibagikan (opsional)</legend>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={options.include_address} onChange={() => toggle('include_address')} />
            <span>Sertakan alamat</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={options.include_phone} onChange={() => toggle('include_phone')} />
            <span>Sertakan nomor telepon</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={options.include_emergency_contact} onChange={() => toggle('include_emergency_contact')} />
            <span>Sertakan kontak darurat</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={options.include_nik} onChange={() => toggle('include_nik')} />
            <span>Sertakan NIK penuh</span>
          </label>
          <label className="flex flex-wrap items-center gap-2">
            <span>Foto hasil scan (kulit/luka), bila ada:</span>
            <select
              value={options.photo_hours ?? -1}
              onChange={(e) => setOptions((prev) => ({ ...prev, photo_hours: Number(e.target.value) }))}
              className="rounded-lg border border-teal-200 bg-white px-2 py-1"
              aria-label="Masa tayang foto scan"
            >
              {PHOTO_CHOICES.map((c) => <option key={c.hours} value={c.hours}>{c.label}</option>)}
            </select>
          </label>
        </fieldset>
      )}

      {isPicking ? (
        <SoapBundleSharePicker initialRecordId={recordId} options={options} />
      ) : (
        <button
          type="button"
          onClick={() => setIsPicking(true)}
          className="rounded-xl bg-teal-700 px-4 py-2 text-white"
        >
          Pilih catatan lalu buat QR
        </button>
      )}

      {active && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void revoke()}
          className="rounded-xl bg-rose-700 px-4 py-2 text-white disabled:opacity-50"
        >
          {busy ? <><BusySkeleton /> Mencabut...</> : 'Cabut akses QR lama'}
        </button>
      )}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </section>
  );
}
