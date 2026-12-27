'use client';

import type { EmergencyContactItem } from '@/domain/entities/emergency-ice';

interface ContactListProps {
  contacts: EmergencyContactItem[];
  copiedId: string | null;
  onToggleActive: (id: string) => void;
  onEdit: (contact: EmergencyContactItem) => void;
  onDelete: (id: string) => void;
  onCopyInvite: (key: string, link: string) => void;
  onShareInvite: (contactName: string, link: string) => void;
  /** Sembunyikan lencana "Menunggu Start"; hanya status Terhubung yang ditandai. */
  hidePending?: boolean;
}

export function ContactList({
  contacts,
  copiedId,
  onToggleActive,
  onEdit,
  onDelete,
  onCopyInvite,
  onShareInvite,
  hidePending = false,
}: ContactListProps) {
  return (
    <div className="space-y-2.5">
      {contacts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
          Belum ada kontak darurat. Tambahkan minimal 1 kontak keluarga atau teman.
        </p>
      ) : (
        contacts.map((c) => (
          <div
            key={c.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{c.name}</span>
                  {c.relation ? (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      {c.relation}
                    </span>
                  ) : null}
                  {c.telegram_linked || !hidePending ? <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      c.telegram_linked
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {c.telegram_linked
                      ? `Terhubung${c.telegram_username ? ` (@${c.telegram_username})` : ''}`
                      : 'Menunggu Start Telegram'}
                  </span> : null}
                </div>
                <p className="text-sm text-slate-500 mt-0.5">{c.phone}</p>
              </div>

              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={c.is_active}
                    onChange={() => onToggleActive(c.id)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600"
                  />
                  Kirim SOS
                </label>
                <button
                  type="button"
                  onClick={() => onEdit(c)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(c.id)}
                  className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                >
                  Hapus
                </button>
              </div>
            </div>

            {!c.telegram_linked && c.invite_link ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-amber-50/70 px-3 py-2.5">
                <span className="text-sm text-amber-900">
                  Kirim link undangan ini ke {c.name} agar terhubung:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onCopyInvite(c.id, c.invite_link!)}
                    className="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-amber-900 ring-1 ring-amber-200"
                  >
                    {copiedId === c.id ? 'Tersalin!' : 'Salin Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareInvite(c.name, c.invite_link!)}
                    className="rounded-lg bg-amber-900 px-3 py-1.5 text-sm font-bold text-white"
                  >
                    Bagikan
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ))
      )}
    </div>
  );
}
