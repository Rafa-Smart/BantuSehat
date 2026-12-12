'use client';

import { AlertTriangleIcon } from '../components/icons';
import type { PatientDataRights } from './use-patient-data-rights';

interface DeleteAccountZoneProps {
  rights: PatientDataRights;
}

export function DeleteAccountZone({ rights }: DeleteAccountZoneProps) {
  const {
    deleteError,
    showDeleteConfirm,
    deleteConfirmText,
    setDeleteConfirmText,
    deletingAccount,
    handleDeleteAccount,
    openDeleteConfirm,
    cancelDeleteConfirm,
  } = rights;
  return (
    <div className="pt-4 border-t border-[#edf3f5] mt-5">
      <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-extrabold text-rose-900 flex items-center gap-1.5">
              <AlertTriangleIcon size={15} className="text-rose-700 shrink-0" />
              <span>Hapus Akun &amp; Data Permanen</span>
            </h4>
            <p className="mt-1 text-xs text-rose-800/90 leading-relaxed">
              Menghapus akun, rekam medis, tautan QR SOAP aktif, dan salinan SOAP pasien di riwayat dokter dalam BantuSehat.
            </p>
          </div>
        </div>

        {deleteError ? (
          <p role="alert" className="mt-2.5 text-xs font-semibold text-rose-900 bg-rose-100 px-3 py-1.5 rounded-lg">
            {deleteError}
          </p>
        ) : null}

        {!showDeleteConfirm ? (
          <button
            type="button"
            onClick={() => openDeleteConfirm()}
            className="mt-3 rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800 transition-colors cursor-pointer"
          >
            HAPUS AKUN
          </button>
        ) : (
          <div className="mt-3 pt-3 border-t border-rose-200 space-y-2.5">
            <label className="block text-xs font-bold text-rose-900">
              Ketik <code className="bg-rose-100 px-1.5 py-0.5 rounded">HAPUS AKUN</code> untuk konfirmasi:
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="HAPUS AKUN"
                className="mt-1.5 w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs text-rose-950 focus:border-rose-600 focus:outline-none"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={deletingAccount || deleteConfirmText.trim() !== 'HAPUS AKUN'}
                onClick={() => void handleDeleteAccount()}
                className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
              >
                {deletingAccount ? 'Menghapus...' : 'Konfirmasi Hapus Permanen'}
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={cancelDeleteConfirm}
                className="rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-xs font-bold text-rose-800 hover:bg-rose-50 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
