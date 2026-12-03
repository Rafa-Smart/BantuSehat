import Link from 'next/link';
import {
  type SkinScanResult,
  type HamClassProbability,
  formatHamPercentage,
  isAbcdeHighSuspicion,
} from '@/domain/entities/scanner';
import { formatClinicalCitation } from '@/domain/entities/chat';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { FocusOverlayComparisonSlider } from '@/presentation/components/focus-overlay-comparison-slider';
import {
  EmergencyIcon,
  LocalHospitalIcon,
  BrokenImageIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  RemoveCircleOutlineIcon,
  HelpOutlineIcon,
} from '@/presentation/components/icons';

export interface DermaResultsViewProps {
  result: SkinScanResult | null;
  originalImageUrl?: string | null;
  errorMessage?: string | null;
  isScanning?: boolean;
  onRetry?: () => void;
  onNavigateToRadar?: () => void;
}

function getRiskBadge(category: string): { label: string; classes: string } {
  switch (category.toLowerCase()) {
    case 'urgent':
      return { label: 'PERLU DINILAI SEGERA', classes: 'bg-rose-50 text-rose-700 border-rose-300 font-bold' };
    case 'high':
      return { label: 'PERLU PENILAIAN', classes: 'bg-rose-50 text-rose-700 border-rose-300 font-bold' };
    case 'moderate':
    case 'medium':
      return { label: 'PERLU DIPANTAU', classes: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'low':
      return { label: 'SKOR MODEL RENDAH', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    default:
      return { label: 'HASIL BELUM DIKETAHUI', classes: 'bg-slate-50 text-slate-700 border-slate-200' };
  }
}

interface AbcdeRowProps {
  label: string;
  isDetected: boolean | null;
}

function AbcdeRow({ label, isDetected }: AbcdeRowProps) {
  let statusText = 'Belum diketahui';
  let badgeClasses = 'bg-white text-slate-600 border-slate-200';
  let icon = <HelpOutlineIcon size={14} className="text-slate-500" />;

  if (isDetected === true) {
    statusText = 'Terdeteksi';
    badgeClasses = 'bg-rose-50 text-rose-700 border-rose-200 font-semibold';
    icon = <CheckCircleIcon size={14} className="text-rose-600" />;
  } else if (isDetected === false) {
    statusText = 'Tidak terdeteksi';
    badgeClasses = 'bg-slate-50 text-slate-600 border-slate-200';
    icon = <RemoveCircleOutlineIcon size={14} className="text-slate-400" />;
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between py-2 border-b border-sky-100/60 last:border-b-0 gap-1.5 sm:gap-2">
      <span className="text-xs text-text-muted sm:text-text-body">{label}</span>
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border self-start sm:self-auto ${badgeClasses}`}
      >
        {icon}
        <span>{statusText}</span>
      </span>
    </div>
  );
}

function ProbabilityBarItem({ item }: { item: HamClassProbability }) {
  const percent = Math.min(100, Math.max(0, Math.round(item.probability * 100)));

  return (
    <FrostedGlassCard radius={14} padding="p-3" className="mb-2">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-xs font-semibold text-navy-900 truncate">
          {`${item.label} (${item.classCode.toUpperCase()})`}
        </span>
        <span className="text-xs font-bold text-sky-600 shrink-0">
          {formatHamPercentage(item.probability)}
        </span>
      </div>
      <div className="w-full h-1.5 bg-sky-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-sky-500 rounded-full transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </FrostedGlassCard>
  );
}

export function DermaResultsView({
  result,
  originalImageUrl,
  errorMessage,
  isScanning = false,
  onRetry,
  onNavigateToRadar,
}: DermaResultsViewProps) {
  if (isScanning) {
    return (
      <div className="p-8 text-center" role="status" aria-live="polite">
        <div className="inline-block w-8 h-8 border-3 border-sky-200 border-t-navy800 rounded-full animate-spin mb-3" />
        <p className="text-xs sm:text-sm font-medium text-navy-800">
          Menganalisis lesi kulit dan memperkirakan area fokus model...
        </p>
      </div>
    );
  }

  if (errorMessage && !result) {
    return (
      <div className="p-5 rounded-2xl bg-rose-50/80 border border-rose-200 text-rose-900">
        <div className="flex items-start gap-3">
          <BrokenImageIcon className="text-rose-600 shrink-0 mt-0.5" size={20} />
          <div className="flex-1">
            <h3 className="font-heading text-sm font-bold">Terjadi Kesalahan Analisis</h3>
            <p className="text-xs mt-1 text-rose-800 leading-relaxed">{errorMessage}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-3 px-4 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors"
              >
                Coba lagi
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!result) {
    return null;
  }

  const riskCat = result.riskCategory.toLowerCase();
  const isUrgentRisk = riskCat === 'urgent';
  const needsPromptAssessment = isUrgentRisk || riskCat === 'high';
  const riskBadge = getRiskBadge(result.riskCategory);

  return (
    <div className="space-y-4" aria-label="Hasil Analisis Lesi Kulit">
      {/* Urgent / Prompt Assessment Alert Banner */}
      {needsPromptAssessment && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 sm:p-5 rounded-2xl bg-rose-50 border-2 border-rose-400 text-rose-950 shadow-sm"
        >
          <div className="flex items-center gap-2 mb-2">
            <EmergencyIcon className="text-rose-600 shrink-0" size={22} />
            <h3 className="font-heading text-xs sm:text-sm font-extrabold tracking-wide text-rose-700">
              {isUrgentRisk ? 'PERLU PENILAIAN SEGERA' : 'DISARANKAN PENILAIAN TENAGA KESEHATAN'}
            </h3>
          </div>
          <p className="text-xs sm:text-sm font-medium text-rose-900 mb-3 leading-relaxed">
            {isUrgentRisk
              ? 'Sinyal model ini perlu segera ditinjau tenaga kesehatan. Hasil foto bukan diagnosis dan tidak dapat memastikan lesi aman.'
              : 'Sinyal model ini perlu ditinjau tenaga kesehatan. Hasil foto bukan diagnosis dan tidak memastikan jenis lesi.'}
          </p>
          {onNavigateToRadar ? (
            <button
              type="button"
              onClick={onNavigateToRadar}
              className="w-full flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-navy-800 text-white text-xs sm:text-sm font-semibold hover:bg-navy-900 transition-colors"
            >
              <LocalHospitalIcon size={18} />
              <span>Cari fasilitas kesehatan</span>
            </button>
          ) : (
            <Link
              href="/app/radar"
              className="w-full flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-navy-800 text-white text-xs sm:text-sm font-semibold hover:bg-navy-900 transition-colors"
            >
              <LocalHospitalIcon size={18} />
              <span>Cari fasilitas kesehatan</span>
            </Link>
          )}
        </div>
      )}

      {/* Screening Disclaimer */}
      <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-amber-900 text-xs leading-relaxed flex items-start gap-2.5">
        <AlertTriangleIcon size={18} className="text-amber-600 shrink-0 mt-0.5" />
        <p>
          Skrining eksperimental. Hasil dan skor AI belum tervalidasi klinis, bukan diagnosis, dan
          tidak dapat memastikan lesi aman. Periksakan perubahan yang membesar, berdarah, nyeri, atau
          membuat Anda khawatir.
        </p>
      </div>

      {/* Focus Overlay Comparison Slider */}
      {originalImageUrl && result.focusOverlayBase64 && (
        <div>
          <h3 className="font-heading text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
            Perkiraan area fokus model
          </h3>
          <FocusOverlayComparisonSlider
            originalImageUrl={originalImageUrl}
            overlayImageUrl={`data:image/png;base64,${result.focusOverlayBase64}`}
            title="Perkiraan area fokus model"
            height={240}
          />
        </div>
      )}

      {/* AI Screening Summary Card */}
      <div>
        <h3 className="font-heading text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
          Hasil skrining berbantuan AI
        </h3>
        <FrostedGlassCard radius={20} padding="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border ${riskBadge.classes}`}
            >
              {riskBadge.label}
            </span>
            <span className="font-heading text-sm sm:text-base font-bold text-navy-900">
              {result.label}
            </span>
          </div>

          <p className="text-xs text-text-muted mb-2">
            {`Skor keyakinan yang diberikan model: ${(result.confidence * 100).toFixed(1)}% (bukan probabilitas klinis)`}
          </p>

          <div className="mb-3 rounded-xl border border-sky-100 bg-sky-50/70 p-3">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-navy-800">
              Yang tampak pada foto
            </p>
            <p className="text-xs sm:text-sm text-text-body leading-relaxed">
              {result.visualDescription}
            </p>
          </div>

          <p className="text-xs sm:text-sm text-text-body leading-relaxed whitespace-pre-line">
            {result.recommendation}
          </p>
        </FrostedGlassCard>
      </div>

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

      {/* ABCDE Checklist Card */}
      <div>
        <h3 className="font-heading text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
          Checklist ABCDE dari AI (perlu konfirmasi tenaga kesehatan)
        </h3>
        <FrostedGlassCard radius={20} padding="p-4 sm:p-5">
          <div className="divide-y divide-sky-100">
            <AbcdeRow label="A - Asymmetry (Asimetris)" isDetected={result.abcde.asymmetry} />
            <AbcdeRow
              label="B - Border Irregularity (Tepi Tidak Beraturan)"
              isDetected={result.abcde.borderIrregularity}
            />
            <AbcdeRow
              label="C - Color Variegation (Warna Bervariasi)"
              isDetected={result.abcde.colorVariegation}
            />
            <AbcdeRow
              label="D - Diameter > 6mm (perlu skala)"
              isDetected={result.abcde.diameterGreaterThan6mm}
            />
            <AbcdeRow
              label="E - Berubah dari waktu ke waktu (riwayat)"
              isDetected={result.abcde.evolving}
            />
          </div>

          <div className="mt-4 pt-3 border-t border-sky-100">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-navy-900">
                Temuan visual terdeteksi
              </span>
              <span
                className={`inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full text-xs font-bold ${
                  isAbcdeHighSuspicion(result.abcde)
                    ? 'bg-rose-100 text-rose-700 border border-rose-300'
                    : 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                }`}
              >
                {result.abcde.positiveVisualFindings}
              </span>
            </div>
            <p className="text-[11px] text-text-muted mt-1">
              Kriteria yang belum diketahui tidak dihitung sebagai negatif.
            </p>
          </div>
        </FrostedGlassCard>
      </div>

      {/* Class Probabilities Distribution */}
      {result.classProbabilities && result.classProbabilities.length > 0 && (
        <div>
          <h3 className="font-heading text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
            Distribusi kelas yang dikembalikan layanan
          </h3>
          <div className="space-y-1">
            {result.classProbabilities.map((item, idx) => (
              <ProbabilityBarItem key={`${item.classCode}-${idx}`} item={item} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
