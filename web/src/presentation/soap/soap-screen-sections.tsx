'use client';

import Link from 'next/link';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { SaveToSoapButton } from './save-to-soap-button';
import { PatientMetaBanner } from './patient-meta-banner';
import { SoapNarrativeTimeline } from './soap-narrative-timeline';
import { SoapSubjectiveCard } from './soap-subjective-card';
import { SoapObjectiveCard } from './soap-objective-card';
import { SoapAssessmentCard } from './soap-assessment-card';
import { SoapPlanCard } from './soap-plan-card';
import { IntegritySealCard } from './integrity-seal-card';
import { SoapActionToolbar } from './soap-action-toolbar';
import { SoapShareCard } from './soap-share-card';
import type { SoapRecord } from '@/domain/entities/soap';
import { recordLastSoapDate } from '@/composition/soap';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';
import type { SoapHistoryItem } from './use-soap-screen';

interface SoapHistoryPreviewProps {
  soapHistory: SoapHistoryItem[];
  selectedRecordId?: string;
  onSelectRecord: (id: string) => void;
}

/** Tanggal riwayat: ISO dari backend diformat; rekam lama yang menyimpan teks tanggal ditampilkan apa adanya. */
function formatRecordDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const day = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const time = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  return `${day} · ${time}`;
}

export function SoapHistoryPreview({ soapHistory, selectedRecordId, onSelectRecord }: SoapHistoryPreviewProps) {
  if (soapHistory.length === 0) return null;
  return (
    <section aria-label="Daftar riwayat SOAP" className="soap-history-preview rounded-2xl border border-sky-100 bg-white p-4 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-navy-900">Riwayat Catatan SOAP Tersimpan ({soapHistory.length})</h2>
        <span className="text-[11px] text-text-muted">Klik untuk melihat catatan lama tanpa menghapus yang baru</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {soapHistory.slice(0, 6).map((item) => {
          const isSelected = selectedRecordId === item.record_id;
          return (
            <button key={item.record_id} type="button" onClick={() => onSelectRecord(item.record_id)}
              className={`rounded-xl border p-3 text-left transition ${isSelected ? 'border-teal-500 bg-teal-50/70 ring-1 ring-teal-500' : 'border-slate-200 hover:border-sky-400 hover:bg-sky-50/50'}`}
            >
              <span className="block truncate text-xs font-bold text-navy-900">{item.chief_complaint || 'Ringkasan konsultasi'}</span>
              <span className="mt-1 block text-[11px] text-slate-600">
                {formatRecordDateTime(item.created_at)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

interface SoapHistoryDialogProps {
  isOpen: boolean;
  onClose: () => void;
  isHistoryLoading: boolean;
  historyError: string | null;
  soapHistory: SoapHistoryItem[];
  onSelectRecord: (id: string) => void;
}

export function SoapHistoryDialog({ isOpen, onClose, isHistoryLoading, historyError, soapHistory, onSelectRecord }: SoapHistoryDialogProps) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="soap-history-title" className="soap-history-dialog w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 p-4">
          <div><h2 id="soap-history-title" className="font-bold text-slate-900">Riwayat Catatan</h2><p className="text-xs text-slate-500">Dokumen tersimpan pada akun Anda</p></div>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Tutup</button>
        </div>
        <div className="max-h-[70dvh] space-y-2 overflow-y-auto p-4">
          {isHistoryLoading ? <LoadingSkeleton variant="list" label="Memuat dokumen SOAP" /> : historyError ? <p role="alert" className="py-8 text-center text-sm text-rose-700">{historyError}</p> : soapHistory.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Belum ada dokumen SOAP tersimpan.</p> : soapHistory.map((item) => (
            <button key={item.record_id} type="button" onClick={() => onSelectRecord(item.record_id)} className="w-full rounded-xl border border-slate-200 p-3 text-left hover:border-sky-400 hover:bg-sky-50">
              <span className="block break-words text-sm font-semibold text-slate-800">{item.chief_complaint || 'Ringkasan konsultasi'}</span>
              <span className="mt-1 block text-xs text-slate-600">{new Date(item.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} · {new Date(item.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
              <span className="mt-1 block break-words text-xs text-slate-500">{item.clinical_summary || item.record_number}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

interface SoapEmptyStateProps {
  requestedConsultationId?: string;
  activeJourney: ClinicalJourney | null;
  onSaved: (record: SoapRecord) => void;
}

export function SoapEmptyState({ requestedConsultationId, activeJourney, onSaved }: SoapEmptyStateProps) {
  return (
    <div className="soap-empty rounded-3xl border border-slate-200 bg-white p-8 text-center space-y-3 shadow-xs">
      <span className="soap-empty__icon" aria-hidden="true">S·O·A·P</span>
      <h3 className="text-base font-bold text-navy-900">Belum Ada Catatan SOAP yang Dibuka</h3>
      <p className="text-xs text-slate-600 max-w-md mx-auto">
        SOAP dibuat saat Anda memilih data yang akan disimpan. Mulai di sini atau gunakan tombol <strong>Simpan ke SOAP</strong> dari Chat AI, Skrining, Deteksi Dini, atau Pindai.
      </p>
      <div className="pt-2 flex justify-center">
        <SaveToSoapButton
          sources={{ consultation_id: requestedConsultationId ?? activeJourney?.chatConsultationId ?? undefined, screening_record_id: activeJourney?.screening?.recordId ?? undefined }}
          label="Buat atau Tambah ke SOAP"
          onSaved={(saved) => { recordLastSoapDate(saved.createdAt); onSaved(saved); }}
        />
      </div>
      <div className="soap-empty__links">
        <Link href="/app/chat">Buka Chat AI</Link>
        <Link href="/app/pindai">Buka Pindai</Link>
      </div>
    </div>
  );
}

interface SoapRecordContentProps {
  record: SoapRecord;
  onExport: () => void;
  isExporting: boolean;
}

export function SoapRecordContent({ record, onExport, isExporting }: SoapRecordContentProps) {
  return (
    <div className="soap-record space-y-6 animate-fade-in">
      <PatientMetaBanner patient={record.patient} recordNumber={record.recordNumber} createdAt={record.createdAt} />
      <SoapNarrativeTimeline record={record} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        <SoapSubjectiveCard subjective={record.subjective} />
        <SoapObjectiveCard objective={record.objective} />
        <SoapAssessmentCard assessment={record.assessment} />
        <SoapPlanCard plan={record.plan} />
      </div>
      <IntegritySealCard digitalSignatureSha256={record.digitalSignatureSha256} verificationQrUrl={record.verificationQrUrl} legalDisclaimer={record.legalDisclaimer} />
      <SoapActionToolbar record={record} onExport={onExport} isExporting={isExporting} />
      <SoapShareCard key={record.recordId} recordId={record.recordId} />
    </div>
  );
}
