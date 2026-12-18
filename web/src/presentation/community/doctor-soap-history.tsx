'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  clearPendingSoapToken,
  getDoctorSoapHistory,
  readPendingSoapToken,
  readSoapShare,
  saveSoapShare,
} from '@/composition/soap';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import { formatSoapFullText } from '@/domain/entities/soap';
import { SoapNarrativeTimeline } from '../soap/soap-narrative-timeline';

type Copy = { id: string; saved_at: string; snapshot: Record<string, unknown> };
type Detector = { detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>> };

function extractToken(value: string): string {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.pathname !== '/soap/share') return '';
    return new URLSearchParams(url.hash.slice(1)).get('token') || '';
  } catch { return ''; }
}

export function DoctorSoapHistory({ role }: { role: string }) {
  const router = useRouter();
  const [copies, setCopies] = useState<Copy[]>([]);
  const [input, setInput] = useState('');
  const [message, setMessage] = useState('');
  const [selected, setSelected] = useState<Copy | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  async function load() {
    try {
      const { records } = await getDoctorSoapHistory();
      if (!Array.isArray(records)) throw new Error('Riwayat SOAP belum dapat dimuat.');
      setCopies(records);
    }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Riwayat SOAP gagal dimuat.'); }
  }

  useEffect(() => {
    if (role !== 'doctor' && role !== 'doctor_applicant') return;
    const start = window.setTimeout(() => { void load(); }, 0);
    const pending = readPendingSoapToken();
    if (pending) {
      readSoapShare(pending).then(() => saveSoapShare(pending)).then(() => {
        clearPendingSoapToken();
        setMessage('SOAP dari tautan pendaftaran otomatis tersimpan di riwayat.');
        return load();
      }).catch((cause) => setMessage(cause instanceof Error ? cause.message : 'SOAP dari pendaftaran belum tersimpan. Buka tautan pasien dan coba lagi.'));
    }
    return () => window.clearTimeout(start);
  }, [role]);

  useEffect(() => {
    if (!scanning) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    async function start() {
      const Factory = (window as unknown as { BarcodeDetector?: new (options: { formats: string[] }) => Detector }).BarcodeDetector;
      if (!Factory) { setMessage('Pemindai QR tidak didukung browser ini. Gunakan Google Lens atau tempel tautan.'); setScanning(false); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped || !videoRef.current) { stream.getTracks().forEach((track) => track.stop()); return; }
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const detector = new Factory({ formats: ['qr_code'] });
        timer = window.setInterval(async () => {
          if (!videoRef.current || stopped) return;
          try {
            const results = await detector.detect(videoRef.current);
            const url = results.find((item) => extractToken(item.rawValue));
            if (url) { setInput(url.rawValue); setScanning(false); }
          } catch { /* kamera belum siap */ }
        }, 500);
      } catch { setMessage('Kamera tidak tersedia. Izinkan kamera atau tempel tautan QR.'); setScanning(false); }
    }
    void start();
    return () => { stopped = true; if (timer) window.clearInterval(timer); stream?.getTracks().forEach((track) => track.stop()); };
  }, [scanning]);

  async function open() {
    const token = extractToken(input);
    if (!token) { setMessage('Tempel tautan SOAP yang valid dari QR pasien.'); return; }
    try { await readSoapShare(token); router.push(`/soap/share#token=${encodeURIComponent(token)}`); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'QR tidak berlaku.'); }
  }

  return <section className="rounded-3xl border bg-white p-6 space-y-4">
    <h2 className="text-xl font-bold">SOAP pasien</h2>
    <p className="text-sm text-slate-600">Pindai QR pasien untuk melihat SOAP, lalu tekan Simpan ke riwayat pada halaman SOAP.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => setScanning((value) => !value)} className="rounded-xl bg-teal-700 px-4 py-2 text-white">{scanning ? 'Tutup kamera' : 'Pindai QR'}</button>
      <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Atau tempel tautan QR" aria-label="Tautan SOAP" className="min-w-0 flex-1 rounded-xl border px-3 py-2" />
      <button type="button" onClick={() => void open()} className="rounded-xl border px-4 py-2">Buka SOAP</button>
    </div>
    {scanning && <video ref={videoRef} playsInline muted className="max-h-72 w-full rounded-xl bg-black object-cover" />}
    {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
    <h3 className="font-bold">Riwayat tersimpan</h3>
    {copies.length === 0 ? <p className="text-sm text-slate-600">Belum ada SOAP yang disimpan.</p> : <div className="space-y-2">{copies.map((copy) => <button key={copy.id} type="button" onClick={() => setSelected(copy)} className="block w-full rounded-xl border p-3 text-left hover:bg-teal-50"><strong>{String(copy.snapshot.patient_name || 'Pasien')}</strong> · {new Date(copy.saved_at).toLocaleString('id-ID')}<br /><span className="text-sm">{String(copy.snapshot.record_number || '')}</span></button>)}</div>}
    {selected && (() => {
      const parsed = parseSoapPreviewResponse({ ...selected.snapshot, record_id: selected.snapshot.id });
      return (
        <div className="rounded-xl bg-slate-50 p-4 space-y-4">
          <button type="button" onClick={() => setSelected(null)} className="text-sm underline">Tutup</button>
          <SoapNarrativeTimeline record={parsed} />
          <pre className="whitespace-pre-wrap text-sm">{formatSoapFullText(parsed)}</pre>
          <details className="mt-4">
            <summary className="cursor-pointer font-bold">Seluruh data SOAP tersimpan</summary>
            <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(selected.snapshot, null, 2)}</pre>
          </details>
        </div>
      );
    })()}
  </section>;
}
