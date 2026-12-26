'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';

interface ConsultationNoteEditorProps {
  note: string;
  onNoteChange: (value: string) => void;
  share: boolean;
  onShareChange: (value: boolean) => void;
  saving: boolean;
  onSave: () => void | Promise<void>;
  rows?: number;
}

/** Editor catatan klinis dokter + pilihan kirim ke pasien. Dipakai di ruang video dan halaman Catatan. */
export function ConsultationNoteEditor({ note, onNoteChange, share, onShareChange, saving, onSave, rows = 8 }: ConsultationNoteEditorProps) {
  return (
    <div className="space-y-3">
      <textarea
        rows={rows}
        maxLength={5000}
        value={note}
        onChange={(event) => onNoteChange(event.target.value)}
        aria-label="Catatan klinis dokter"
        placeholder="Catat anamnesis, diagnosis kerja, edukasi, atau tindak lanjut pasien…"
        className="w-full resize-y rounded-xl border border-sky-200 bg-sky-50/40 p-3 text-sm text-navy-900 outline-none focus:border-sky-500"
      />
      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-sky-50 p-3 text-xs text-navy-900">
        <input type="checkbox" checked={share} onChange={(event) => onShareChange(event.target.checked)} className="mt-0.5 h-4 w-4 cursor-pointer accent-navy-900" />
        <span>
          <span className="block font-bold">Kirim catatan ini ke pasien</span>
          <span className="text-text-muted">Pasien dapat membaca dan menyimpannya di halaman Konsultasi. Hilangkan centang untuk menarik kembali.</span>
        </span>
      </label>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-text-muted">{note.length}/5000</span>
        <button type="button" disabled={saving} onClick={() => void onSave()} className="min-h-10 cursor-pointer rounded-full bg-navy-900 px-5 py-2 text-xs font-bold text-white disabled:opacity-50">
          {saving ? <><BusySkeleton /> Menyimpan…</> : 'Simpan Catatan'}
        </button>
      </div>
    </div>
  );
}
