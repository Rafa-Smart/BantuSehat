import Link from 'next/link';
import { UiGlyph } from '../components/ui-glyph';
import {
  type BpomMedicine,
  isGeneralInfoMedicine,
  formatBrandNames,
  getDrugClassificationLabel,
  medicineRefFromSourceUrl,
} from '@/domain/entities/radar';

export interface MedicineCardProps {
  medicine: BpomMedicine;
  className?: string;
}

function MedicineCardFooter({ medicine }: { medicine: BpomMedicine }) {
  const detailRef = medicineRefFromSourceUrl(medicine.sourceUrl);
  const registration = medicine.bpomRegistrationNumber?.trim();
  const verificationUrl = registration
    ? `https://cekbpom.pom.go.id/all-produk?${new URLSearchParams({ query: registration })}`
    : null;
  return (
    <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        {medicine.isPrescriptionRequired ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-md border border-red-200">
            <span>℞</span><span>Wajib Resep Dokter</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
            <span>✓</span><span>Bebas Tanpa Resep</span>
          </span>
        )}
        {medicine.canPurchaseOnline && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
            <UiGlyph name="medicine" size={13} /><span>Tersedia Online (PSEF)</span>
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {detailRef && (
          <Link
            href={`/app/obat/${encodeURIComponent(detailRef)}`}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 transition-all"
          >
            <span>Lihat detail</span>
          </Link>
        )}
        <Link
          href={`/app/pengingat?title=${encodeURIComponent(medicine.genericName)}&dosage=${encodeURIComponent(medicine.standardDosage || '')}&from=radar`}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 transition-all"
        >
          <span>⏰</span><span>Atur Jadwal Minum</span>
        </Link>
        {verificationUrl && (
          <a href={verificationUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-all cursor-pointer">
            <span>Cek izin edar BPOM ↗</span>
          </a>
        )}
      </div>
    </div>
  );
}

export function MedicineCard({
  medicine,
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
  const isGeneralInfo = isGeneralInfoMedicine(medicine);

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

          {isGeneralInfo && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
              <span>Informasi umum</span>
            </span>
          )}
          {medicine.bpomRegistrationNumber && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
              <UiGlyph name="shield" size={13} />
              <span>{`No. Izin Edar: ${medicine.bpomRegistrationNumber}`}</span>
            </span>
          )}
        </div>

        {medicine.registrationExpiresAt && (
          <span className="text-[10px] text-text-muted font-medium">
            {`Izin edar berlaku s/d ${medicine.registrationExpiresAt}`}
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
          <span className="font-bold text-navy-900 block mb-0.5">Untuk Mengatasi:</span>
          <p className="leading-relaxed">{medicine.indication}</p>
        </div>
      )}

      {/* Standard Dosage */}
      {medicine.standardDosage && (
        <div className="mt-2 text-xs text-slate-700">
          <span className="font-semibold text-slate-800">Dosis Umum: </span>
          <span>{medicine.standardDosage}</span>
        </div>
      )}

      {/* Warnings & Precautions */}
      {medicine.warnings && !isGeneralInfo && (
        <div className="mt-2 text-xs text-amber-800 bg-amber-50/70 p-2 rounded-xl border border-amber-200/80 flex items-start gap-1.5">
          <span className="select-none">⚠️</span>
          <p className="leading-relaxed">{medicine.warnings}</p>
        </div>
      )}

      {/* Prescription / Online Sales Regulatory Callout */}
      <MedicineCardFooter medicine={medicine} />
    </article>
  );
}
