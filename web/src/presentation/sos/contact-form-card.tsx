'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import type { SosValidatePhoneResponse } from '@/domain/entities/emergency-ice';
import { ContactPhoneCheck } from './contact-phone-check';

interface ContactFormCardProps {
  nameInput: string;
  onNameChange: (value: string) => void;
  phoneInput: string;
  onPhoneChange: (value: string) => void;
  relationInput: string;
  onRelationChange: (value: string) => void;
  validating: boolean;
  saving: boolean;
  editingId: string | null;
  phoneCheck: SosValidatePhoneResponse | null;
  copiedId: string | null;
  onCopy: (key: string, link: string) => void;
  deferInvite?: boolean;
  onSubmit: () => void;
  onCancelEdit: () => void;
}

export function ContactFormCard(props: ContactFormCardProps) {
  const { validating, saving, editingId, phoneCheck } = props;
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
      <div className="grid gap-3 sm:grid-cols-3">
        <input
          type="text"
          value={props.nameInput}
          onChange={(e) => props.onNameChange(e.target.value)}
          placeholder="Nama (mis. Ibu, Budi)"
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-500"
        />
        <div className="relative">
          <input
            type="tel"
            value={props.phoneInput}
            onChange={(e) => props.onPhoneChange(e.target.value)}
            placeholder={props.deferInvite ? "No HP (0812xxx)" : "No HP (0812xxx) — dicek otomatis"}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-500"
          />
          {validating ? (
            <span className="mt-1 block text-xs font-medium text-teal-700">
              Memeriksa status Telegram otomatis...
            </span>
          ) : null}
        </div>
        <input
          type="text"
          value={props.relationInput}
          onChange={(e) => props.onRelationChange(e.target.value)}
          placeholder="Hubungan (Orang Tua, Teman)"
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-500"
        />
      </div>

      {phoneCheck && !props.deferInvite ? (
        <ContactPhoneCheck
          phoneCheck={phoneCheck}
          copiedId={props.copiedId}
          onCopy={props.onCopy}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={saving || validating}
          onClick={() => props.onSubmit()}
          className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60"
        >
          {saving ? <><BusySkeleton /> Menyimpan...</> : editingId ? 'Simpan Perubahan Kontak' : '+ Tambah Kontak Darurat'}
        </button>
        {editingId ? (
          <button
            type="button"
            onClick={props.onCancelEdit}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600"
          >
            Batal Edit
          </button>
        ) : null}
      </div>
    </div>
);
}
