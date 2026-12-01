import Link from 'next/link';
import { UiGlyph } from '../components/ui-glyph';
import {
  type BpomMedicine,
  formatBrandNames,
  getDrugClassificationLabel,
} from '@/domain/entities/radar';

export interface MedicineCardProps {
  medicine: BpomMedicine;
  onScheduleReminder?: (medicine: BpomMedicine) => void;
  className?: string;
}

export function MedicineCard({
  medicine,
  onScheduleReminder,
  className = '',
}: MedicineCardProps) {
  const classLabel = getDrugClassificationLabel(medicine.drugClass);

  const drugBadgeColor =
    medicine.drugClass === 'bebas'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : medicine.drugClass === 'bebasTerbatas'
        ? 'bg-sky-50 text-sky-800 border-sky-200'
        : 'bg-red-50 text-red-800 border-red-200';

  const brandNamesFormatted = formatBrandNames(medicine.brandNames);

  return (
    <article
      tabIndex={0}
      role="region"
      aria-label={medicine.genericName}
      className={`rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs hover:shadow-md transition-all duration-200 ${className}`}
    >
      {/* Top Badges: Drug Class & BPOM NIE */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${drugBadgeColor}`}
          >
            {medicine.drugClass === 'keras' && (
              <span className="w-3.5 h-3.5 rounded-full bg-red-600 text-white text-[9px] font-black inline-flex items-center justify-center">
                K
              </span>
            )}
            <span>{classLabel}</span>
          </span>

          {medicine.bpomRegistrationNumber && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
              <UiGlyph name="shield" size={13} />
              <span>{`NIE: ${medicine.bpomRegistrationNumber}`}</span>
            </span>
          )}
        </div>

        {medicine.registrationExpiresAt && (
          <span className="text-[10px] text-text-muted font-medium">
            {`Izin s/d ${medicine.registrationExpiresAt}`}
          </span>
        )}
      </div>

      {/* Main Generic Name */}
      <h3 className="text-base sm:text-lg font-bold text-navy-900 tracking-tight leading-snug">
        {medicine.genericName}
      </h3>

      {/* Brand Names */}
      {brandNamesFormatted !== '-' && (
        <p className="text-xs text-text-muted mt-1">
          <span className="font-semibold text-slate-700">Merk Dagang: </span>
          <span>{brandNamesFormatted}</span>
        </p>
      )}

      {/* Indication */}
      {medicine.indication && (
        <div className="mt-2.5 text-xs text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
          <span className="font-bold text-navy-900 block mb-0.5">Indikasi Klinis:</span>
          <p className="leading-relaxed">{medicine.indication}</p>
        </div>
      )}

      {/* Standard Dosage */}
      {medicine.standardDosage && (
        <div className="mt-2 text-xs text-slate-700">
          <span className="font-semibold text-slate-800">Dosis Acuan: </span>
          <span>{medicine.standardDosage}</span>
        </div>
      )}

      {/* Warnings & Precautions */}
      {medicine.warnings && (
        <div className="mt-2 text-xs text-amber-800 bg-amber-50/70 p-2 rounded-xl border border-amber-200/80 flex items-start gap-1.5">
          <span className="select-none">⚠️</span>
          <p className="leading-relaxed">{medicine.warnings}</p>
        </div>
      )}

      {/* Prescription / Online Sales Regulatory Callout */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {medicine.isPrescriptionRequired ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-md border border-red-200">
              <span>℞</span>
              <span>Wajib Resep Dokter</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              <span>✓</span>
              <span>Bebas Tanpa Resep</span>
            </span>
          )}

          {medicine.canPurchaseOnline && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
              <UiGlyph name="medicine" size={13} />
              <span>Tersedia Online (PSEF)</span>
            </span>
          )}
        </div>

        {/* Action Buttons: PIONAS & Reminder */}
        <div className="flex items-center gap-2">
          {onScheduleReminder ? (
            <button
              type="button"
              onClick={() => onScheduleReminder(medicine)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 transition-all cursor-pointer"
            >
              <span>⏰</span>
              <span>Pasang Pengingat</span>
            </button>
          ) : (
            <Link
              href={`/app/pengingat?title=${encodeURIComponent(medicine.genericName)}&dosage=${encodeURIComponent(medicine.standardDosage || '')}`}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 transition-all cursor-pointer no-underline"
            >
              <span>⏰</span>
              <span>Pasang Pengingat</span>
            </Link>
          )}

          {medicine.sourceUrl && (
            <a
              href={medicine.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-all cursor-pointer"
            >
              <span>
                {medicine.sourceUrl.includes('pom.go.id') || medicine.sourceUrl.includes('kemkes.go.id')
                  ? 'BPOM PIONAS ↗'
                  : 'OpenFDA / NIH ↗'}
              </span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
