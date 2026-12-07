'use client';

import { useEffect, useState } from 'react';
import { loadSoapHistoryRecords } from '@/data/soap/soap-history-client';
import { getSessionSoaps, saveSessionSoap, sendSessionSoap } from '@/data/soap/soap-sharing-client';
import { parseSoapPreviewResponse } from '@/data/soap/soap-mappers';
import { formatSoapFullText, type SoapRecord } from '@/domain/entities/soap';
import { SoapNarrativeTimeline } from '../soap/soap-narrative-timeline';

type History = { record_id: string; record_number: string; chief_complaint: string };

export function SessionSoapPanel({ appointmentId, isDoctor, active }: { appointmentId: string; isDoctor: boolean; active: boolean }) {
  const [history, setHistory] = useState<History[]>([]);
  const [selected, setSelected] = useState('');
  const [received, setReceived] = useState<SoapRecord[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!active || isDoctor) return;
    loadSoapHistoryRecords().then((rows) => setHistory(rows as History[])).catch((cause) => setMessage(cause instanceof Error ? cause.message : 'Riwayat SOAP gagal dimuat.'));
  }, [active, isDoctor]);

  useEffect(() => {
    if (!active || !isDoctor) return;
    const refresh = () => getSessionSoaps(appointmentId).then((data) => setReceived(data.records.map(parseSoapPreviewResponse))).catch((cause) => setMessage(cause instanceof Error ? cause.message : 'SOAP sesi gagal dimuat.'));
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(timer);
  }, [active, isDoctor, appointmentId]);

  async function send() {
    if (!selected) return;
    setBusy(true); setMessage('');
    try { await sendSessionSoap(appointmentId, selected); setMessage('SOAP dikirim privat ke dokter di sesi ini.'); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'SOAP gagal dikirim.'); }
    finally { setBusy(false); }
  }

  async function save(recordId: string) {
    setBusy(true); setMessage('');
    try { await saveSessionSoap(appointmentId, recordId); setMessage('Salinan SOAP tersimpan di riwayat dokter.'); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'SOAP gagal disimpan.'); }
    finally { setBusy(false); }
  }

  if (!active) return null;
  return <section className="rounded-2xl border bg-white p-5 space-y-3">
    <h2 className="text-lg font-bold">SOAP dalam konsultasi</h2>
    <p className="text-sm text-slate-600">Akses privat hanya untuk dokter di sesi ini dan berakhir saat konsultasi selesai. Pengiriman ini tidak mengaktifkan QR publik.</p>
    {isDoctor ? received.length ? received.map((record) => <div key={record.recordId} className="rounded-xl border p-4 space-y-3"><SoapNarrativeTimeline record={record} /><details><summary className="cursor-pointer text-xs font-bold text-slate-700">Lihat ringkasan teks lengkap RME</summary><pre className="mt-2 whitespace-pre-wrap text-sm">{formatSoapFullText(record)}</pre></details><button type="button" disabled={busy} onClick={() => void save(record.recordId)} className="mt-3 rounded-xl bg-teal-700 px-4 py-2 text-white">Simpan ke riwayat</button></div>) : <p>Menunggu SOAP dari pasien.</p> : <div className="flex flex-wrap gap-2"><select aria-label="Pilih SOAP" value={selected} onChange={(event) => setSelected(event.target.value)} className="rounded-xl border p-2"><option value="">Pilih SOAP dari riwayat</option>{history.map((item) => <option key={item.record_id} value={item.record_id}>{item.record_number} · {item.chief_complaint}</option>)}</select><button type="button" disabled={busy || !selected} onClick={() => void send()} className="rounded-xl bg-teal-700 px-4 py-2 text-white disabled:opacity-50">Kirim SOAP</button></div>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}
