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
}

export function ContactList({
  contacts,
  copiedId,
  onToggleActive,
  onEdit,
  onDelete,
  onCopyInvite,
  onShareInvite,
}: ContactListProps) {
  return (
    <div className="space-y-2">
      {contacts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-xs text-slate-500">
          Belum ada kontak darurat. Tambahkan minimal 1 kontak keluarga atau teman.
        </p>
      ) : (
        contacts.map((c) => (
          <div
            key={c.id}
            className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">{c.name}</span>
                  {c.relation ? (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {c.relation}
                    </span>
                  ) : null}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      c.telegram_linked
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {c.telegram_linked
                      ? `Terhubung${c.telegram_username ? ` (@${c.telegram_username})` : ''}`
                      : 'Menunggu Start Telegram'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">{c.phone}</p>
              </div>

              <div className="flex items-center gap-1.5">
                <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={c.is_active}
                    onChange={() => onToggleActive(c.id)}
                    className="rounded border-slate-300 text-teal-600"
                  />
                  Kirim SOS
                </label>
                <button
                  type="button"
                  onClick={() => onEdit(c)}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(c.id)}
                  className="rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                >
                  Hapus
                </button>
              </div>
            </div>

            {!c.telegram_linked && c.invite_link ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50/70 px-2.5 py-2">
                <span className="text-[11px] text-amber-900">
                  Kirim link undangan ini ke {c.name} agar terhubung:
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onCopyInvite(c.id, c.invite_link!)}
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900 ring-1 ring-amber-200"
                  >
                    {copiedId === c.id ? 'Tersalin!' : 'Salin Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareInvite(c.name, c.invite_link!)}
                    className="rounded-lg bg-amber-900 px-2.5 py-1 text-[11px] font-bold text-white"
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
