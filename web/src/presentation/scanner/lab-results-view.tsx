import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import Link from 'next/link';
import type { LabScanResult, LabBiomarker } from '@/domain/entities/scanner';
import { getBiomarkerStatusLabel } from '@/domain/entities/scanner';
import { formatClinicalCitation } from '@/domain/entities/chat';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { EmergencyIcon, LocalHospitalIcon, BrokenImageIcon } from '@/presentation/components/icons';
import { LabReportedPercentages } from './lab-reported-percentages';
import { PatientSummaryCard } from './patient-summary-card';
import { ScanExplanationPanel } from './scan-explanation-panel';
import { ScanTechnicalDetails } from './scan-technical-details';

export interface LabResultsViewProps {
  result: LabScanResult | null;
  errorMessage?: string | null;
  isScanning?: boolean;
  onRetry?: () => void;
  onNavigateToRadar?: () => void;
}

function getStatusBadgeClasses(status: LabBiomarker['status']): string {
  switch (status) {
    case 'panic':
      return 'bg-rose-50 text-rose-700 border-rose-300 font-bold';
    case 'high':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'low':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'normal':
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

function LabPanicBanner({ panicAlerts, onNavigateToRadar }: { panicAlerts: string[]; onNavigateToRadar?: () => void }) {
  return (
    <div role="alert" aria-live="assertive" className="p-4 sm:p-5 rounded-2xl bg-rose-50 border-2 border-rose-400 text-rose-950 shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <EmergencyIcon className="text-rose-600 shrink-0" size={22} />
        <h3 className="font-heading text-xs sm:text-sm font-extrabold tracking-wide text-rose-700">PERINGATAN NILAI KRITIS LABORATORIUM</h3>
      </div>
      <ul className="space-y-1 mb-3 text-xs sm:text-sm font-semibold text-rose-900">
        {panicAlerts.map((alert, idx) => <li key={idx} className="flex items-start gap-1.5"><span className="text-rose-500 font-bold">•</span><span>{alert}</span></li>)}
      </ul>
      {onNavigateToRadar ? (
        <button type="button" onClick={onNavigateToRadar} className="w-full flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-navy-800 text-white text-xs sm:text-sm font-semibold hover:bg-navy-900 transition-colors"><LocalHospitalIcon size={18} /><span>Cari fasilitas kesehatan</span></button>
      ) : (
        <Link href="/app/radar" className="w-full flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-navy-800 text-white text-xs sm:text-sm font-semibold hover:bg-navy-900 transition-colors"><LocalHospitalIcon size={18} /><span>Cari fasilitas kesehatan</span></Link>
      )}
    </div>
  );
}

export function LabResultsView({ result, errorMessage, isScanning = false, onRetry, onNavigateToRadar }: LabResultsViewProps) {
  if (isScanning) return <LoadingSkeleton variant="cards" count={2} label="Mengekstrak hasil laboratorium" />;

  if (errorMessage && !result) {
    return (
      <div className="p-5 rounded-2xl bg-rose-50/80 border border-rose-200 text-rose-900">
        <div className="flex items-start gap-3">
          <BrokenImageIcon className="text-rose-600 shrink-0 mt-0.5" size={20} />
          <div className="flex-1">
            <h3 className="font-heading text-sm font-bold">Terjadi Kesalahan Analisis</h3>
            <p className="text-xs mt-1 text-rose-800 leading-relaxed">{errorMessage}</p>
            {onRetry && <button type="button" onClick={onRetry} className="mt-3 px-4 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors">Coba lagi</button>}
          </div>
        </div>
      </div>
    );
  }

  if (!result) return null;

  return (
    <div className="space-y-4" aria-label="Hasil Analisis Laboratorium">
      {result.hasPanicValues && <LabPanicBanner panicAlerts={result.panicAlerts} onNavigateToRadar={onNavigateToRadar} />}

      {result.patientSummary && <PatientSummaryCard summary={result.patientSummary} />}
      {!result.patientSummary && <div>
        <h3 className="font-heading text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
          Ringkasan skrining laboratorium (bukan diagnosis)
        </h3>
        <FrostedGlassCard radius={20} padding="p-4 sm:p-5">
          <p className="text-xs sm:text-sm text-text-body leading-relaxed whitespace-pre-line">
            {result.summary}
          </p>
        </FrostedGlassCard>
      </div>}

      {result.patientSummary ? (
        <ScanTechnicalDetails><ScanExplanationPanel explanation={result.explanation} /></ScanTechnicalDetails>
      ) : (
        <ScanExplanationPanel explanation={result.explanation} />
      )}

      {result.unreadRows && result.unreadRows.length > 0 && (
        <section aria-label="Baris dokumen yang belum dinilai otomatis" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <h4 className="text-sm font-bold text-navy-900">Baris lain di dokumen Anda ({result.unreadRows.length})</h4>
          <p className="mt-1 text-xs sm:text-sm text-text-muted">Teks ini terbaca dari dokumen tetapi belum bisa dinilai otomatis. Tanyakan artinya kepada dokter.</p>
          <ul className="mt-2 space-y-1 text-xs sm:text-sm text-text-body">
            {result.unreadRows.map((row, i) => <li key={i} className="rounded-lg bg-slate-50 px-3 py-1.5">{row}</li>)}
          </ul>
        </section>
      )}

      {/* Clinical Citations */}
      {result.citations && result.citations.length > 0 && (
        <div>
          <h4 className="text-[11px] font-semibold text-text-muted mb-2">
            Dasar Pedoman &amp; Kepustakaan Klinis:
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {result.citations.map((c, idx) => (
              <span
                key={idx}
                className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-sky-100 text-navy-800 border border-sky-200"
              >
                {formatClinicalCitation(c)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Biomarkers Detected */}
      {result.biomarkers.length === 0 ? (
        <FrostedGlassCard radius={20} padding="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <BrokenImageIcon className="text-navy-700 shrink-0 mt-0.5" size={20} />
            <p className="text-xs sm:text-sm text-text-body leading-relaxed">
              Tidak ada parameter yang berhasil dikenali dari dokumen ini. Hasil kosong bukan berarti
              hasil laboratorium normal. Periksa keterbacaan dokumen dan pilih file yang lebih jelas
              untuk mencoba lagi.
            </p>
          </div>
        </FrostedGlassCard>
      ) : (
        <div>
          <h3 className="font-heading text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
            {`Parameter laboratorium terdeteksi (${result.biomarkers.length})`}
          </h3>
          <div className="space-y-2.5">
            {result.biomarkers.map((b, idx) => {
              const referenceRange =
                b.refLow == null && b.refHigh == null
                  ? 'Batas normal tidak tercantum pada dokumen; tanyakan ke dokter atau laboratorium.'
                  : `Rentang rujukan${b.referenceSource === 'report' ? ' pada laporan' : b.referenceSource === 'standard' ? ' bawaan aplikasi' : ''}: ${b.refLow ?? 'batas bawah tidak tercantum'} – ${
                      b.refHigh ?? 'batas atas tidak tercantum'
                    }${b.unit ? ` ${b.unit}` : ''}`;

              return (
                <FrostedGlassCard key={`${b.testName}-${idx}`} radius={16} padding="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="font-heading text-xs sm:text-sm font-bold text-navy-900">
                      {b.testName}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border self-start sm:self-auto ${getStatusBadgeClasses(
                        b.status,
                      )}`}
                    >
                      {b.status === 'normal' ? 'Dalam rentang rujukan' : getBiomarkerStatusLabel(b.status)}
                    </span>
                  </div>

                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-base sm:text-lg font-bold text-navy-900">{b.value}</span>
                    <span className="text-xs text-text-muted">{b.unit}</span>
                  </div>

                  <p className="mt-1.5 text-[11px] sm:text-xs text-text-muted">{referenceRange}</p>
                  {b.description && <p className="mt-2 text-xs leading-relaxed text-text-body">{b.description}</p>}

                  {b.loincCode && b.loincCode.trim() !== '' && (
                    <p className="mt-1 text-[10px] font-mono text-sky-600">
                      {`LOINC: ${b.loincCode}`}
                    </p>
                  )}
                </FrostedGlassCard>
              );
            })}
          </div>
        </div>
      )}
      <LabReportedPercentages items={result.reportedPercentages} />
    </div>
  );
}
