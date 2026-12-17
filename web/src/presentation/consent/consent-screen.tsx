'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import Link from 'next/link';
import type { PatientConsent } from '@/domain/entities/patient-consent';
import { FALLBACK_PATIENT_CONSENT } from '@/composition/consent';
import { WorkspacePanel } from '../workspace/workspace-panel';
import { WorkspacePageHeader } from '../workspace/workspace-page-header';
import { AlertTriangleIcon, CheckIcon } from '../components/icons';
import { UiGlyph } from '../components/ui-glyph';
import { useConsentScreen } from './use-consent-screen';

export interface ConsentScreenProps {
  initialConsent?: PatientConsent;
  onAccept?: () => Promise<void>;
  onSignOut?: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  className?: string;
}

export function ConsentScreen({
  initialConsent = FALLBACK_PATIENT_CONSENT,
  onAccept, onSignOut, onDeleteAccount, className = '',
}: ConsentScreenProps) {
  const {
    consent, noticeRead, setNoticeRead, healthDataAccepted, setHealthDataAccepted,
    aiProcessingAcknowledged, setAiProcessingAcknowledged,
    isBusy, error, canAccept,
    showDeleteModal, setShowDeleteModal, deleteInput, setDeleteInput,
    handleAccept, handleSignOut, handleDeletePermanent,
  } = useConsentScreen({ initialConsent, onAccept, onSignOut, onDeleteAccount });

  return (
    <div className={`mx-auto w-full max-w-4xl space-y-5 ${className}`}>
      <WorkspacePageHeader
        title="Pemberitahuan &amp; Persetujuan Privasi"
        eyebrow="PERLINDUNGAN DATA PRIBADI"
        details={
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-lg bg-white/10 px-2.5 py-1.5">{`Versi: ${consent.noticeVersion}`}</span>
            {consent.accepted ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1.5 text-emerald-900">
                <CheckIcon size={12} /> Persetujuan Aktif
              </span>
            ) : (
              <span className="rounded-lg bg-amber-100 px-2.5 py-1.5 text-amber-900">Menunggu Persetujuan</span>
            )}
          </div>
        }
      />

      {error ? (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-800 leading-relaxed font-semibold flex items-start gap-2 text-left">
          <span className="shrink-0 font-bold">⚠️</span><span>{error}</span>
        </div>
      ) : null}

      <WorkspacePanel className="space-y-5 p-4 text-left sm:p-6">
        {/* Notice sections */}
        <div className="space-y-4 text-sm leading-relaxed text-text-body divide-y divide-slate-100">
          {consent.noticeSections.map((sec, idx) => (
            <div key={idx} className={idx > 0 ? 'pt-3.5 space-y-1' : 'space-y-1'}>
              <h2 className="font-bold text-sm text-navy-800 flex items-center gap-1.5">
                <span className="text-sky-600 font-extrabold">{idx + 1}.</span><span>{sec.heading}</span>
              </h2>
              <p className="text-text-body font-normal">{sec.body}</p>
            </div>
          ))}
        </div>

        {/* Checkboxes */}
        <div className="pt-4 border-t border-slate-200/80 space-y-3">
          {[
            { checked: noticeRead, onChange: setNoticeRead, label: 'Saya telah membaca dan memahami seluruh pemberitahuan privasi di atas.' },
            { checked: healthDataAccepted, onChange: setHealthDataAccepted, label: 'Saya menyetujui pemrosesan data kesehatan (keluhan, hasil lab, foto medis) semata-mata untuk layanan klinis BantuSehat.' },
            { checked: aiProcessingAcknowledged, onChange: setAiProcessingAcknowledged, label: 'Saya memahami bahwa AI berfungsi sebagai Clinical Decision Support System (CDSS) dan bukan pengganti diagnosis dokter.' },
          ].map(({ checked, onChange, label }, i) => (
            <label key={i} className="flex items-start gap-3 cursor-pointer group">
              <input type="checkbox" checked={checked} disabled={isBusy} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 rounded mt-0.5 text-sky-600 focus:ring-sky-500 cursor-pointer" />
              <span className="text-xs font-semibold text-text-main group-hover:text-navy-800 leading-snug">{label}</span>
            </label>
          ))}
        </div>

        {/* Actions */}
        <div className="pt-4 border-t border-slate-200/80 space-y-3">
          <button type="button" disabled={!canAccept || isBusy} onClick={handleAccept}
            className="w-full py-3.5 px-4 rounded-xl bg-navy-800 hover:bg-navy-900 active:scale-[0.98] text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
            {isBusy ? (<><BusySkeleton /><span>Memproses...</span></>) : consent.accepted ? <span>Lanjutkan ke Aplikasi</span> : <span>Setujui &amp; Lanjutkan</span>}
          </button>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button type="button" disabled={isBusy} onClick={handleSignOut} className="px-4 py-2 rounded-xl text-xs font-bold text-text-muted hover:text-navy-800 hover:bg-slate-100 transition-all cursor-pointer">Keluar Akun</button>
            <button type="button" disabled={isBusy} onClick={() => setShowDeleteModal(true)} className="px-4 py-2 rounded-xl text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-all cursor-pointer">Hapus Akun &amp; Data Permanen</button>
          </div>
        </div>
      </WorkspacePanel>

      <div className="text-center pt-2">
        <Link href="/sos" className="inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-600 hover:text-rose-700 hover:underline">
          <UiGlyph name="emergency" size={16} /><span>Darurat Medis? Panggil 119</span>
        </Link>
      </div>

      {showDeleteModal ? (
        <div role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-6 space-y-4 text-left">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangleIcon size={20} />
              <h2 id="delete-dialog-title" className="text-base font-extrabold text-navy-800">Hapus Akun dan Data Permanen?</h2>
            </div>
            <p className="text-xs text-text-body leading-relaxed font-normal">
              Seluruh riwayat rekam medis SOAP, foto scan laboratorium/kulit, dan kredensial akun akan dimusnahkan secara permanen. Tindakan ini <strong>tidak dapat dibatalkan</strong>.
            </p>
            <div className="space-y-1.5 pt-1">
              <label htmlFor="delete-confirm-input" className="block text-xs font-bold text-text-main">
                Ketik <strong className="text-rose-600 font-black">HAPUS AKUN</strong> untuk konfirmasi:
              </label>
              <input id="delete-confirm-input" type="text" value={deleteInput} onChange={(e) => setDeleteInput(e.target.value)}
                placeholder="HAPUS AKUN"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 font-bold uppercase" />
            </div>
            <div className="flex items-center justify-end gap-3 pt-3">
              <button type="button" onClick={() => { setShowDeleteModal(false); setDeleteInput(''); }} className="px-4 py-2 rounded-xl text-xs font-bold text-text-body hover:bg-slate-100">Batal</button>
              <button type="button" disabled={deleteInput.trim().toUpperCase() !== 'HAPUS AKUN' || isBusy} onClick={handleDeletePermanent}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed shadow-xs">
                Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
