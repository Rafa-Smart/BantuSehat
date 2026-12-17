'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import QRCode from 'qrcode';
import { createSoapShare, getSoapShareStatus, revokeSoapShare } from '@/composition/soap';
import type { SoapShareOptions } from '@/domain/entities/soap';

const DEFAULT_OPTIONS: SoapShareOptions = {
  include_address: false,
  include_phone: false,
  include_emergency_contact: false,
  include_nik: false,
};

export function SoapShareCard({ recordId }: { recordId: string }) {
  const [url, setUrl] = useState('');
  const [qr, setQr] = useState('');
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(false);
  const [error, setError] = useState('');
  const [options, setOptions] = useState<SoapShareOptions>(DEFAULT_OPTIONS);

  useEffect(() => {
    let mounted = true;
    getSoapShareStatus(recordId)
      .then((result) => { if (mounted) setActive(result.active); })
      .catch((cause) => { if (mounted) setError(cause instanceof Error ? cause.message : 'Status akses gagal dimuat.'); });
    return () => { mounted = false; };
  }, [recordId]);

  useEffect(() => {
    let isMounted = true;
    if (url) {
      QRCode.toDataURL(url, { width: 240, margin: 2 })
        .then((image) => { if (isMounted) setQr(image); })
        .catch(() => { if (isMounted) setError('QR gagal dibuat. Gunakan tautan di bawah.'); });
    }
    return () => { isMounted = false; };
  }, [url]);

  async function share() {
    setBusy(true);
    setError('');
    try {
      const result = await createSoapShare(recordId, options);
      setUrl(result.url);
      setActive(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal membagikan SOAP.');
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    setBusy(true);
    setError('');
    try {
      await revokeSoapShare(recordId);
      setUrl('');
      setQr('');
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
      <h3 className="font-bold text-slate-900">Bagikan SOAP ini</h3>
      <p className="text-sm text-slate-700">
        Tautan QR dapat dibuka siapa saja yang memilikinya sampai Anda mencabut akses. Secara bawaan, QR menampilkan SOAP serta identitas klinis dasar (nama, usia, jenis kelamin) dan profil medis terbaru. Salinan yang sudah disimpan dokter tetap ada jika QR dicabut.
      </p>

      {!url && (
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
        </fieldset>
      )}

      {active && !url && (
        <p className="text-sm text-amber-900">
          QR masih aktif. Buat QR baru untuk menampilkannya lagi; QR lama akan otomatis berhenti berlaku.
        </p>
      )}
      {!url && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void share()}
          className="rounded-xl bg-teal-700 px-4 py-2 text-white disabled:opacity-50"
        >
          {busy ? <><BusySkeleton /> Menyiapkan...</> : active ? 'Buat QR baru' : 'Bagikan'}
        </button>
      )}
      {url && (
        <>
          {qr && <Image src={qr} width={240} height={240} alt="QR untuk membuka SOAP ini" unoptimized />}
          <a href={url} className="block break-all text-sm text-teal-800 underline">{url}</a>
        </>
      )}
      {active && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void revoke()}
          className="rounded-xl bg-rose-700 px-4 py-2 text-white disabled:opacity-50"
        >
          Cabut akses
        </button>
      )}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </section>
  );
}
