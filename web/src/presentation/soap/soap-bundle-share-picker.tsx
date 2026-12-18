'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import QRCode from 'qrcode';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { createSoapShareBundle, loadSoapHistoryRecords, revokeSoapShareBundle } from '@/composition/soap';
import type { SoapShareOptions } from '@/domain/entities/soap';
import { formatSoapDayLabel, groupSoapByDay } from '@/domain/soap/soap-day-groups';
import type { SoapHistoryItem } from './use-soap-screen';

interface SoapBundleSharePickerProps {
  initialRecordId: string;
  options: SoapShareOptions;
}

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Pasien memilih catatan dulu (per grup hari atau per catatan), baru QR dibuat.
 * QR hanya memuat catatan yang dicentang.
 */
export function SoapBundleSharePicker({ initialRecordId, options }: SoapBundleSharePickerProps) {
  const [items, setItems] = useState<SoapHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set([initialRecordId]));
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');
  const [bundleId, setBundleId] = useState('');
  const [qr, setQr] = useState('');
  const groups = useMemo(() => groupSoapByDay(items), [items]);

  useEffect(() => {
    let active = true;
    loadSoapHistoryRecords()
      .then((records) => { if (active) setItems(records as SoapHistoryItem[]); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Riwayat SOAP belum dapat dimuat.'); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!url) return;
    let active = true;
    QRCode.toDataURL(url, { width: 240, margin: 2 })
      .then((image) => { if (active) setQr(image); })
      .catch(() => { if (active) setError('QR gagal dibuat. Gunakan tautan di bawah.'); });
    return () => { active = false; };
  }, [url]);

  const setIds = (ids: readonly string[], check: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (check) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  async function revokeQr() {
    setIsBusy(true);
    setError('');
    try {
      await revokeSoapShareBundle(bundleId);
      setUrl('');
      setQr('');
      setBundleId('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal mencabut QR.');
    } finally {
      setIsBusy(false);
    }
  }

  async function createQr() {
    setIsBusy(true);
    setError('');
    try {
      const result = await createSoapShareBundle([...selected], options);
      setBundleId(result.bundle_id);
      setUrl(result.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal membuat QR.');
    } finally {
      setIsBusy(false);
    }
  }

  if (isLoading) return <LoadingSkeleton variant="list" label="Memuat riwayat SOAP" />;

  if (url) {
    return (
      <div className="space-y-3">
        {qr && <Image src={qr} width={240} height={240} alt="QR untuk membuka catatan yang dipilih" unoptimized />}
        <p className="text-sm text-slate-700">QR berisi {selected.size} catatan.</p>
        <a href={url} className="block break-all text-sm text-teal-800 underline">{url}</a>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => { setUrl(''); setQr(''); }} className="rounded-xl border border-teal-700 px-4 py-2 text-teal-900">
            Ubah pilihan
          </button>
          <button type="button" onClick={() => void revokeQr()} disabled={isBusy} className="rounded-xl bg-rose-700 px-4 py-2 text-white disabled:opacity-50">
            Cabut QR ini
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {groups.length === 0 && <p className="text-sm text-slate-600">Belum ada catatan SOAP tersimpan.</p>}
      {groups.map((group) => {
        const ids = group.items.map((item) => item.record_id);
        const allChecked = ids.every((id) => selected.has(id));
        return (
          <fieldset key={group.dayKey || 'unknown'} className="space-y-2 rounded-xl border border-teal-200 bg-white p-3 text-sm">
            <legend className="px-1 font-semibold text-slate-900">{formatSoapDayLabel(group.dayKey)}</legend>
            <label className="flex items-center gap-2 font-semibold text-slate-800">
              <input type="checkbox" checked={allChecked} onChange={() => setIds(ids, !allChecked)} />
              <span>Pilih semua catatan hari ini ({ids.length})</span>
            </label>
            {group.items.map((item) => (
              <label key={item.record_id} className="flex items-start gap-2 pl-4">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={selected.has(item.record_id)}
                  onChange={() => setIds([item.record_id], !selected.has(item.record_id))}
                />
                <span>
                  <span className="block text-xs text-slate-500">{formatTime(item.created_at)} • {item.record_number}</span>
                  <span className="block text-slate-800">{item.chief_complaint || 'Ringkasan konsultasi'}</span>
                </span>
              </label>
            ))}
          </fieldset>
        );
      })}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <button
        type="button"
        disabled={isBusy || selected.size === 0}
        onClick={() => void createQr()}
        className="rounded-xl bg-teal-700 px-4 py-2 text-white disabled:opacity-50"
      >
        {isBusy ? <><BusySkeleton /> Menyiapkan...</> : `Buat QR untuk ${selected.size} catatan`}
      </button>
    </div>
  );
}
