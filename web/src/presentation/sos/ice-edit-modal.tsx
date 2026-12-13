'use client';

import type { Dispatch, FormEvent, SetStateAction } from 'react';
import type { EmergencyIceProfile } from '@/domain/entities/emergency-ice';
import { IceEditFields } from './ice-edit-fields';

interface IceEditModalProps {
  editForm: EmergencyIceProfile;
  setEditForm: Dispatch<SetStateAction<EmergencyIceProfile>>;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function IceEditModal({ editForm, setEditForm, onClose, onSubmit }: IceEditModalProps) {
  return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ice-edit-title"
        className="fixed inset-0 z-50 bg-navy-950/55 flex items-center justify-center p-4 overflow-y-auto"
      >
        <div className="w-full max-w-lg bg-surface-pure border border-sky-200 rounded-3xl p-5 sm:p-6 text-left space-y-4 shadow-[0_18px_50px_rgba(8,40,56,0.14)] my-8">
          <div className="flex flex-wrap gap-3 items-center justify-between pb-2 border-b border-sky-200">
            <h3 id="ice-edit-title" className="text-base font-bold text-text-main">
              Perbarui Profil Medis ICE
            </h3>
            <button
              type="button"
              onClick={() => onClose()}
              aria-label="Tutup profil ICE"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-text-muted hover:text-text-main hover:bg-sky-100"
            >
              ✕
            </button>
          </div>

          <form onSubmit={onSubmit} className="space-y-3 text-xs">
            <IceEditFields editForm={editForm} setEditForm={setEditForm} />

            <div className="flex justify-end gap-2 pt-3 border-t border-sky-200">
              <button
                type="button"
                onClick={() => onClose()}
                className="px-4 py-2 rounded-xl text-text-muted hover:text-text-main bg-surface-pure font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-white bg-rose-600 hover:bg-rose-500 font-bold"
              >
                Simpan Profil ICE
              </button>
            </div>
          </form>
        </div>
      </div>
  );
}
