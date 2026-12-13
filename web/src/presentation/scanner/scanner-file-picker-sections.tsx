'use client';

/** Bagian opsi per-tab pada ScannerFilePicker. */

interface LabOptionsProps {
  isScanning: boolean;
  labGender: 'male' | 'female' | null;
  onSelectLabGender: (g: 'male' | 'female') => void;
  patientAgeYears: number | null;
  onPatientAgeYearsChange: (age: number | null) => void;
  onClearPickerError: () => void;
}

export function ScannerLabOptions({ isScanning, labGender, onSelectLabGender, patientAgeYears, onPatientAgeYearsChange, onClearPickerError }: LabOptionsProps) {
  return (
    <div className="scanner-picker__fields mt-4 pt-4 border-t border-sky-100">
      <label htmlFor="lab-patient-age" className="block text-xs font-semibold text-navy-800 mb-2">Umur pasien (tahun)</label>
      <input id="lab-patient-age" type="number" inputMode="numeric" min={0} max={120} step={1} value={patientAgeYears ?? ''} disabled={isScanning}
        onChange={(e) => { const v = e.target.value; const age = v === '' ? null : Number(v); onPatientAgeYearsChange(age !== null && Number.isInteger(age) && age >= 0 && age <= 120 ? age : null); }}
        className="min-h-11 w-full max-w-48 rounded-xl border border-sky-200 bg-white px-3 text-sm text-navy-900" aria-describedby="lab-patient-age-help" />
      <p id="lab-patient-age-help" className="text-[11px] text-text-muted mt-1 leading-relaxed">Umur diperlukan karena ambang nilai kritis berbeda untuk pasien dewasa dan anak.</p>
      <label className="block text-xs font-semibold text-navy-800 mb-2">Jenis rentang rujukan pada hasil lab</label>
      <div className="flex flex-wrap gap-2">
        {(['male', 'female'] as const).map((g) => (
          <button key={g} type="button" disabled={isScanning} onClick={() => { onClearPickerError(); onSelectLabGender(g); }}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${labGender === g ? 'bg-navy-800 text-white border-navy-800 shadow-xs' : 'bg-white text-text-body border-sky-200 hover:border-sky-300'} disabled:opacity-50`}>
            {g === 'male' ? 'Acuan laki-laki' : 'Acuan perempuan'}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-text-muted mt-2 leading-relaxed">Pilih jenis rentang yang tercantum pada hasil lab, bukan berdasarkan tebakan. Rentang yang tercetak tetap menjadi rujukan utama; tanyakan ke laboratorium jika tidak yakin.</p>
    </div>
  );
}

interface SkinOptionsProps {
  isScanning: boolean;
  skinEvolvingSigns: boolean | null;
  skinEvolutionAnswered: boolean;
  onSelectSkinEvolution: (val: boolean | null) => void;
  skinNotes: string;
  onChangeSkinNotes: (notes: string) => void;
}

export function ScannerSkinOptions({ isScanning, skinEvolvingSigns, skinEvolutionAnswered, onSelectSkinEvolution, skinNotes, onChangeSkinNotes }: SkinOptionsProps) {
  return (
    <div className="mt-4 pt-3 border-t border-sky-100 space-y-3">
      <div>
        <label className="block text-xs font-semibold text-navy-800 mb-2">Apakah lesi berubah dari waktu ke waktu?</label>
        <div className="flex flex-wrap gap-2">
          {[{ val: true as boolean | null, label: 'Ya, berubah' }, { val: false as boolean | null, label: 'Tidak berubah' }, { val: null, label: 'Belum tahu' }].map(({ val, label }) => (
            <button key={label} type="button" disabled={isScanning} onClick={() => onSelectSkinEvolution(val)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${(val === null ? (skinEvolutionAnswered && skinEvolvingSigns === null) : skinEvolvingSigns === val) ? 'bg-navy-800 text-white border-navy-800 shadow-xs' : 'bg-white text-text-body border-sky-200 hover:border-sky-300'} disabled:opacity-50`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="skin-notes-input" className="block text-xs font-semibold text-navy-800 mb-1">Catatan tambahan (opsional)</label>
        <textarea id="skin-notes-input" value={skinNotes} disabled={isScanning} maxLength={2000} rows={2} onChange={(e) => onChangeSkinNotes(e.target.value)} placeholder="Contoh: kapan mulai berubah, gatal, nyeri, atau berdarah" className="w-full text-xs p-2.5 rounded-xl border border-sky-200 focus:outline-none focus:ring-2 focus:ring-navy-800 focus:border-navy-800 bg-white/80 resize-none disabled:opacity-60" />
        <p className="text-[11px] text-text-muted mt-1">Catatan dan riwayat perubahan akan digabungkan dengan temuan foto saat analisis, lalu dihapus saat foto diganti.</p>
      </div>
    </div>
  );
}

interface WoundOptionsProps {
  isScanning: boolean;
  woundNotes: string;
  onChangeWoundNotes: (notes: string) => void;
}

export function ScannerWoundOptions({ isScanning, woundNotes, onChangeWoundNotes }: WoundOptionsProps) {
  return (
    <div className="mt-4 pt-3 border-t border-sky-100 space-y-2">
      <label htmlFor="wound-notes-input" className="block text-xs font-semibold text-navy-800 mb-1">Keterangan luka (opsional)</label>
      <textarea id="wound-notes-input" value={woundNotes} disabled={isScanning} maxLength={2000} rows={2} onChange={(e) => onChangeWoundNotes(e.target.value)} placeholder="Contoh: kapan terjadi, penyebab, nyeri, demam, cairan/nanah, terkena tanah/kotoran" className="w-full text-xs p-2.5 rounded-xl border border-sky-200 focus:outline-none focus:ring-2 focus:ring-navy-800 focus:border-navy-800 bg-white/80 resize-none disabled:opacity-60" />
      <p className="text-[11px] text-text-muted">Keterangan ini digabungkan dengan temuan foto saat analisis dan dihapus saat foto diganti.</p>
      <p className="text-[11px] text-amber-700 font-medium">Keputusan pencegahan tetanus tetap memerlukan penilaian tenaga kesehatan dan riwayat imunisasi.</p>
    </div>
  );
}
