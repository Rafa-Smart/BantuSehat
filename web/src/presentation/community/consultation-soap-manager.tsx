'use client';

import { useEffect, useState } from 'react';
import { loadSoapHistoryRecords, sendSessionSoap, unsendSessionSoap } from '@/composition/soap';
import { ConsultationSoapList } from './consultation-soap-list';

interface HistoryItem { record_id: string; record_number: string; chief_complaint: string }

/** Pasien mengirim, mengganti, atau menarik SOAP di satu konsultasi; dokter membacanya otomatis. */
export function ConsultationSoapManager({ appointmentId }: { appointmentId: string }) {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [selected, setSelected] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadSoapHistoryRecords()
      .then((rows) => setHistory(rows as HistoryItem[]))
      .catch((cause) => setMessage(cause instanceof Error ? cause.message : 'Riwayat SOAP gagal dimuat.'));
  }, []);

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true); setMessage('');
    try { await action(); setMessage(done); setRefreshKey((key) => key + 1); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Permintaan gagal.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select aria-label="Pilih SOAP untuk dikirim" value={selected} onChange={(event) => setSelected(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-xl border border-sky-200 bg-white p-2 text-sm">
          <option value="">Pilih SOAP dari riwayat</option>
          {history.map((item) => <option key={item.record_id} value={item.record_id}>{item.record_number} · {item.chief_complaint}</option>)}
        </select>
        <button type="button" disabled={busy || !selected} onClick={() => void run(() => sendSessionSoap(appointmentId, selected), 'SOAP terkirim ke dokter.')} className="min-h-11 cursor-pointer rounded-xl bg-teal-700 px-4 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Kirim SOAP</button>
      </div>
      {message && <p role="status" className="text-xs font-semibold text-navy-900">{message}</p>}
      <ConsultationSoapList
        appointmentId={appointmentId}
        refreshKey={refreshKey}
        emptyText="Anda belum mengirim SOAP di konsultasi ini. Pilih SOAP di atas lalu tekan Kirim SOAP; dokter langsung bisa membacanya."
        onRemove={(recordId) => void run(() => unsendSessionSoap(appointmentId, recordId), 'SOAP ditarik dari konsultasi ini.')}
      />
    </div>
  );
}
