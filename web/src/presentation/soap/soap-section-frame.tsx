import { createContext, useContext, type ReactNode } from 'react';

/** Tampilan baca-saja (QR dokter): tombol Ubah disembunyikan, isi bagian sama dengan tampilan pasien. */
export const SoapReadOnlyContext = createContext(false);

export const fieldClass = 'w-full rounded-xl border border-sky-200 bg-white p-3 text-sm text-navy-900 outline-none focus:border-sky-500';

export interface SoapSectionFrameProps {
  label: string;
  editing: boolean;
  disabled: boolean;
  edited: boolean;
  onEdit: () => void;
  /** Isi tampilan biasa. */
  children: ReactNode;
  /** Formulir edit; ditampilkan menggantikan isi saat `editing`. */
  form: ReactNode;
}

/** Bingkai satu bagian SOAP: tombol Ubah di pojok, lencana "diedit", dan penukar tampilan/formulir. */
export function SoapSectionFrame({ label, editing, disabled, edited, onEdit, children, form }: SoapSectionFrameProps) {
  const readOnly = useContext(SoapReadOnlyContext);
  return (
    <div className="relative">
      {!editing && !readOnly && (
        <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
          {edited && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700 border border-violet-200">Sudah diedit</span>}
          <button
            type="button"
            disabled={disabled}
            onClick={onEdit}
            aria-label={`Ubah bagian ${label}`}
            className="min-h-9 rounded-lg border border-sky-200 bg-white px-3 text-[11px] font-bold text-sky-800 hover:bg-sky-50 disabled:opacity-50"
          >
            ✎ Ubah
          </button>
        </div>
      )}
      {editing ? form : children}
    </div>
  );
}

export interface SoapEditFormProps {
  title: string;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: () => void;
  children: ReactNode;
}

/** Kerangka formulir edit: judul, isi, galat, dan tombol Simpan/Batal. */
export function SoapEditForm({ title, busy, error, onCancel, onSubmit, children }: SoapEditFormProps) {
  return (
    <form
      aria-label={`Ubah ${title}`}
      onSubmit={(event) => { event.preventDefault(); onSubmit(); }}
      className="space-y-3 rounded-2xl border border-sky-300 bg-sky-50/40 p-5"
    >
      <h3 className="text-sm font-extrabold text-navy-900">Ubah {title}</h3>
      {children}
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={onCancel} className="min-h-10 rounded-xl border border-sky-200 bg-white px-4 text-xs font-bold text-navy-800">Batal</button>
        <button type="submit" disabled={busy} className="min-h-10 rounded-xl bg-navy-900 px-5 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50">{busy ? 'Menyimpan…' : 'Simpan'}</button>
      </div>
    </form>
  );
}
