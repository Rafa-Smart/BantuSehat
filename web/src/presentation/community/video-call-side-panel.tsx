'use client';

import { useState } from 'react';
import type { Appointment } from '@/composition/community';
import { PatientSoapHistory } from './patient-soap-history';
import { SessionSoapPanel } from './session-soap-panel';
import { ComplaintPanel, VideoCallNotes } from './video-call-notes';

type PanelTab = 'complaint' | 'notes' | 'soap' | 'history';

interface VideoCallSidePanelProps {
  appointmentId: string;
  appointment: Appointment;
  isDoctorOwner: boolean;
  notes: {
    doctorNote: string; setDoctorNote: (value: string) => void;
    shareNote: boolean; setShareNote: (value: boolean) => void;
    savingNote: boolean; onSaveNote: () => void | Promise<void>;
  };
}

/** Panel kerja ruang video. Dokter: SOAP pasien, riwayat, keluhan, catatan. Pasien: keluhan, catatan dokter, kirim SOAP. */
export function VideoCallSidePanel({ appointmentId, appointment, isDoctorOwner, notes }: VideoCallSidePanelProps) {
  const tabs: [PanelTab, string][] = isDoctorOwner
    ? [['soap', 'SOAP'], ['history', 'Riwayat'], ['complaint', 'Keluhan'], ['notes', 'Catatan']]
    : [['soap', 'Kirim SOAP'], ['complaint', 'Keluhan'], ['notes', 'Catatan Dokter']];
  const [tab, setTab] = useState<PanelTab>('soap');
  const canUseSoap = appointment.status === 'confirmed' || appointment.status === 'completed';
  return (
    <aside className="flex min-w-0 flex-col rounded-[24px] border border-sky-100 bg-white xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)]">
      <div role="tablist" aria-label="Panel konsultasi" className={`grid gap-1 border-b border-sky-100 p-2 ${isDoctorOwner ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`min-h-10 cursor-pointer rounded-xl px-2 text-xs font-bold transition-colors ${tab === key ? 'bg-navy-900 text-white' : 'text-text-muted hover:bg-sky-50 hover:text-navy-900'}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
        {tab === 'complaint' && <ComplaintPanel appointment={appointment} isDoctorOwner={isDoctorOwner} />}
        {tab === 'notes' && <VideoCallNotes appointment={appointment} isDoctorOwner={isDoctorOwner} {...notes} />}
        {(tab === 'soap' || tab === 'history') && !canUseSoap && (
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-text-muted">SOAP tersedia setelah janji konsultasi dikonfirmasi.</p>
        )}
        {tab === 'soap' && canUseSoap && <SessionSoapPanel appointmentId={appointmentId} isDoctor={isDoctorOwner} />}
        {tab === 'history' && canUseSoap && isDoctorOwner && <PatientSoapHistory appointmentId={appointmentId} />}
      </div>
    </aside>
  );
}
