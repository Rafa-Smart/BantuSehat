import { UiGlyph } from '../components/ui-glyph';
import type { PatientProfile } from '@/domain/entities/soap';
import { formatSoapDateIndonesian } from '@/domain/entities/soap';

export interface PatientMetaBannerProps {
  patient: PatientProfile;
  recordNumber: string;
  createdAt: string;
}

export function PatientMetaBanner({
  patient,
  recordNumber,
  createdAt,
}: PatientMetaBannerProps) {
  const formattedDate = formatSoapDateIndonesian(createdAt);
  const ageDisplay =
    patient.ageYears != null ? `${patient.ageYears} tahun` : 'Belum tercatat';

  return (
    <section
      aria-label="Identitas Pasien dan Status Rekam Medis"
      className="p-5 bg-surface-pure border border-sky-200 rounded-2xl shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-sky-100">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold tracking-wider text-amber-700 bg-amber-50 border border-amber-200 rounded-lg uppercase">
            <span aria-hidden="true">✦</span>
            <span>Pratinjau Otomatis</span>
          </span>
          <span className="font-mono text-xs font-semibold text-navy-800">
            {recordNumber}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-text-muted">
          <span aria-hidden="true" className="text-sky-600">⏱</span>
          <span>Dibuat:</span>
          <time dateTime={createdAt} className="font-medium text-navy-900">
            {formattedDate}
          </time>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-wider text-sky-600 uppercase mb-1">
            Identitas Pasien
          </div>
          <h2 className="text-lg font-bold text-navy-900 tracking-tight">
            {patient.fullName}
          </h2>

          <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-navy-800 bg-sky-50 border border-sky-200 rounded-lg">
            <UiGlyph name="lock" size={13} className="text-navy-700" />
            <span>NIK ditampilkan tersamarkan</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 p-3 bg-slate-50/80 rounded-xl border border-slate-100 text-xs">
          <div>
            <div className="text-[11px] font-medium text-text-muted">Nomor Induk (NIK)</div>
            <div className="font-mono font-semibold text-navy-900 mt-0.5">{patient.maskedNik}</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-text-muted">Usia Pasien</div>
            <div className="font-medium text-navy-900 mt-0.5">{ageDisplay}</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-text-muted">Jenis Kelamin</div>
            <div className="font-medium text-navy-900 mt-0.5">{patient.gender}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
