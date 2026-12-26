'use client';

import { useState } from 'react';
import type { Appointment } from '@/composition/community';
import { SessionSoapPanel } from './session-soap-panel';
import { ComplaintPanel, VideoCallNotes } from './video-call-notes';

type PanelTab = 'complaint' | 'notes' | 'soap';

interface VideoCallSidePanelProps {
  appointmentId: string;
  appointment: Appointment;
  isDoctorOwner: boolean;
  soapActive: boolean;
  notes: {
    doctorNote: string; setDoctorNote: (value: string) => void;
    shareNote: boolean; setShareNote: (value: boolean) => void;
    savingNote: boolean; onSaveNote: () => void | Promise<void>;
  };
}

/** Panel samping ruang video: keluhan, catatan, dan SOAP dalam satu kartu bertab agar layout rapi. */
export function VideoCallSidePanel({ appointmentId, appointment, isDoctorOwner, soapActive, notes }: VideoCallSidePanelProps) {
  const [tab, setTab] = useState<PanelTab>('complaint');
  const tabs: [PanelTab, string][] = [['complaint', 'Keluhan'], ['notes', isDoctorOwner ? 'Catatan' : 'Catatan Dokter'], ['soap', 'SOAP']];
  return (
    <aside className="flex min-w-0 flex-col rounded-[24px] border border-sky-100 bg-white xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)]">
      <div role="tablist" aria-label="Panel konsultasi" className="grid grid-cols-3 gap-1 border-b border-sky-100 p-2">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`min-h-10 cursor-pointer rounded-xl px-2 text-xs font-bold transition-colors ${tab === key ? 'bg-navy-900 text-white' : 'text-text-muted hover:bg-sky-50 hover:text-navy-900'}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {tab === 'complaint' && <ComplaintPanel appointment={appointment} isDoctorOwner={isDoctorOwner} />}
        {tab === 'notes' && <VideoCallNotes appointment={appointment} isDoctorOwner={isDoctorOwner} {...notes} />}
        {tab === 'soap' && (soapActive
          ? <SessionSoapPanel appointmentId={appointmentId} isDoctor={isDoctorOwner} active />
          : <p className="rounded-xl bg-slate-50 p-3 text-sm text-text-muted">SOAP tersedia saat Anda terhubung di ruang video.</p>)}
      </div>
    </aside>
  );
}
