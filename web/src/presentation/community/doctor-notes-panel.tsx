'use client';

import { useMemo, useState } from 'react';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import type { Appointment } from '@/composition/community';
import { ConsultationNoteEditor } from './consultation-note-editor';
import { ConsultationSoapList } from './consultation-soap-list';
import { saveConsultationNote } from './consultation-note-actions';
import type { DoctorDashboardState } from './use-doctor-dashboard';

type NoteTab = 'note' | 'soap';
const NOTE_STATUSES: Appointment['status'][] = ['confirmed', 'completed'];

/** Catatan klinis per pasien: daftar janji di kiri, editor + pilihan bagikan ke pasien di kanan. */
export function DoctorNotesPanel({ dash }: { dash: DoctorDashboardState }) {
  const { appointments, doctorNotes, setDoctorNotes, reload } = dash;
  const [feedback, setFeedback] = useState('');
  const items = useMemo(
    () => appointments.filter((a) => NOTE_STATUSES.includes(a.status)),
    [appointments],
  );
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [shares, setShares] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<NoteTab>('note');

  const visible = items.filter((a) => (a.patient_name ?? '').toLowerCase().includes(query.trim().toLowerCase()));
  const selected = items.find((a) => a.id === selectedId) ?? visible[0];
  const shared = selected ? (shares[selected.id] ?? Boolean(selected.doctor_note_shared)) : false;

  async function save() {
    if (!selected) return;
    setSaving(true);
    setFeedback('');
    try {
      await saveConsultationNote(selected.id, doctorNotes[selected.id] ?? '', shared);
      setFeedback(shared ? 'Catatan tersimpan dan dikirim ke pasien.' : 'Catatan tersimpan (tidak dikirim ke pasien).');
      await reload();
    } catch (cause) {
      setFeedback(cause instanceof Error ? cause.message : 'Catatan gagal disimpan.');
    } finally {
      setSaving(false);
    }
  }

  if (items.length === 0) {
    return <p className="rounded-2xl bg-white p-6 text-sm text-text-body">Belum ada konsultasi terkonfirmasi atau selesai. Catatan pasien muncul di sini setelah konsultasi berjalan.</p>;
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]">
      <section className="rounded-[24px] bg-white p-4 ring-1 ring-sky-100">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari nama pasien…"
          aria-label="Cari pasien"
          className="w-full rounded-xl border border-sky-200 px-3 py-2 text-sm outline-none focus:border-sky-500"
        />
        <ul className="mt-3 max-h-[60vh] space-y-2 overflow-y-auto">
          {visible.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => setSelectedId(item.id)} aria-pressed={selected?.id === item.id} className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-colors ${selected?.id === item.id ? 'border-navy-900 bg-sky-50' : 'border-sky-100 hover:bg-sky-50'}`}>
                <span className="block text-sm font-bold text-navy-900">{item.patient_name || 'Pasien BantuSehat'}</span>
                <span className="block text-xs text-text-muted">{item.doctor_slots?.starts_at ? formatCommunityDateTime(item.doctor_slots.starts_at) : 'Jadwal konsultasi'}</span>
                <span className="mt-1 flex flex-wrap gap-1 text-[11px] font-bold">
                  <span className={`rounded-full px-2 py-0.5 ${doctorNotes[item.id] ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-text-muted'}`}>{doctorNotes[item.id] ? 'Ada catatan' : 'Belum dicatat'}</span>
                  {item.doctor_note_shared && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-800">Dikirim ke pasien</span>}
                </span>
              </button>
            </li>
          ))}
          {visible.length === 0 && <li className="p-3 text-sm text-text-muted">Pasien tidak ditemukan.</li>}
        </ul>
      </section>

      {selected && (
        <section className="space-y-4 rounded-[24px] bg-white p-5 ring-1 ring-sky-100">
          <div>
            <h2 className="text-base font-bold text-navy-900">{selected.patient_name || 'Pasien BantuSehat'}</h2>
            <p className="text-xs text-text-muted">{selected.doctor_slots?.starts_at ? formatCommunityDateTime(selected.doctor_slots.starts_at) : 'Jadwal konsultasi'}</p>
          </div>
          {selected.note && (
            <p className="whitespace-pre-wrap rounded-xl bg-sky-50/70 p-3 text-sm text-text-body"><span className="font-semibold text-navy-900">Keluhan pasien:</span> {selected.note}</p>
          )}
          <div role="tablist" aria-label="Jenis catatan" className="inline-grid grid-cols-2 gap-1 rounded-2xl bg-sky-50 p-1.5">
            {([['note', 'Catatan dokter'], ['soap', 'SOAP dari pasien']] as const).map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`min-h-11 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${tab === key ? 'bg-navy-900 text-white shadow-sm' : 'text-text-muted hover:bg-white hover:text-navy-900'}`}>{label}</button>
            ))}
          </div>
          {tab === 'note' ? (
            <>
              {feedback && <p role="status" className="rounded-xl bg-sky-50 p-3 text-xs font-semibold text-navy-900">{feedback}</p>}
              <ConsultationNoteEditor
                note={doctorNotes[selected.id] ?? ''}
                onNoteChange={(value) => setDoctorNotes((prev) => ({ ...prev, [selected.id]: value }))}
                share={shared}
                onShareChange={(value) => setShares((prev) => ({ ...prev, [selected.id]: value }))}
                saving={saving}
                onSave={save}
                rows={12}
              />
            </>
          ) : (
            <ConsultationSoapList key={selected.id} appointmentId={selected.id} pollMs={5000} canSave emptyText="Pasien belum mengirim SOAP di konsultasi ini. SOAP yang dikirim pasien saat video call akan muncul di sini." />
          )}
        </section>
      )}
    </div>
  );
}
