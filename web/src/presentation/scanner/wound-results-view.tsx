'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { WoundScanResult } from '@/domain/entities/scanner';
import { formatClinicalCitation } from '@/domain/entities/chat';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ReminderSuggestionDialog, type ReminderData } from '@/presentation/chat/reminder-suggestion-dialog';
import {
  EmergencyIcon,
  LocalHospitalIcon,
  BrokenImageIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  RemoveCircleOutlineIcon,
  PhoneIcon,
  AlarmIcon,
} from '@/presentation/components/icons';

export interface WoundResultsViewProps {
  result: WoundScanResult | null;
  errorMessage?: string | null;
  isScanning?: boolean;
  onRetry?: () => void;
  onNavigateToRadar?: () => void;
  onScheduleReminder?: (data: ReminderData) => void;
}

export function WoundResultsView({
  result,
  errorMessage,
  isScanning = false,
  onRetry,
  onNavigateToRadar,
  onScheduleReminder,
}: WoundResultsViewProps) {
  const [showReminderDialog, setShowReminderDialog] = useState(false);
  const [reminderSavedNotice, setReminderSavedNotice] = useState<string | null>(null);

  if (isScanning) {
    return (
      <div className="p-8 text-center" role="status" aria-live="polite">
        <div className="inline-block w-8 h-8 border-3 border-sky-200 border-t-navy800 rounded-full animate-spin mb-3" />
        <p className="text-xs sm:text-sm font-medium text-navy-800">
          Memeriksa foto, menilai pola luka, dan menyiapkan panduan awal...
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

  const isEmergency = result.emergencyLevel === 'red';
  const isUrgentLevel = result.emergencyLevel === 'yellow';
  const needsTriageAlert = isEmergency || isUrgentLevel;

  const handleSaveReminder = (data: ReminderData) => {
    onScheduleReminder?.(data);
    setReminderSavedNotice(`Pengingat "${data.title}" berhasil dijadwalkan!`);
    setTimeout(() => setReminderSavedNotice(null), 4000);
  };

  return (
    <div className="space-y-4" aria-label="Hasil Analisis Foto Luka">
      {/* Emergency Level Alert Banner */}
      {needsTriageAlert && (
        <div
          role="alert"
          aria-live="assertive"
          className={`p-4 sm:p-5 rounded-2xl border-2 shadow-sm ${
            isEmergency
              ? 'bg-rose-50 border-rose-400 text-rose-950'
              : 'bg-amber-50 border-amber-400 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <EmergencyIcon
              className={isEmergency ? 'text-rose-600 shrink-0' : 'text-amber-600 shrink-0'}
              size={22}
            />
            <h3
              className={`font-heading text-xs sm:text-sm font-extrabold tracking-wide ${
                isEmergency ? 'text-rose-700' : 'text-amber-800'
              }`}
            >
              {isEmergency
                ? 'PRIORITAS DARURAT: EVALUASI SEGERA'
                : 'PERLU PENILAIAN TENAGA KESEHATAN'}
            </h3>
          </div>
          <p className="text-xs sm:text-sm font-medium mb-3 leading-relaxed">
            {isEmergency
              ? 'Hasil klasifikasi menunjukkan perlunya evaluasi segera. Hubungi layanan darurat atau menuju IGD; jangan menunggu aplikasi.'
              : 'Hasil klasifikasi menunjukkan luka perlu dinilai. Foto tidak dapat memastikan tingkat keparahan.'}
          </p>

          {isEmergency ? (
            <a
              href="tel:119"
              className="w-full flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs sm:text-sm font-semibold hover:bg-rose-700 transition-colors"
            >
              <PhoneIcon size={18} />
              <span>Buka Telepon • 119</span>
            </a>
          ) : onNavigateToRadar ? (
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
          Analisis foto luka hanya panduan awal dan belum divalidasi klinis. Perdarahan berat, luka
          dalam, mati rasa, luka gigitan, luka bakar luas, demam, atau nanah memerlukan pemeriksaan
          langsung; jangan menunggu hasil aplikasi.
        </p>
      </div>

      {/* Tetanus Risk Alert */}
      {result.tetanusRisk && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-rose-50/90 border border-rose-300 text-rose-900 text-xs leading-relaxed flex items-start gap-2.5"
        >
          <AlertTriangleIcon size={18} className="text-rose-600 shrink-0 mt-0.5" />
          <p>
            <strong className="font-bold">PERLU EVALUASI TETANUS:</strong> Tenaga kesehatan menilai
            jenis luka dan riwayat imunisasi untuk menentukan apakah pencegahan diperlukan. Foto
            tidak dapat menentukan kebutuhan vaksin atau imunoglobulin.
          </p>
        </div>
      )}

      {/* Wound Pattern Card */}
      <div>
        <h3 className="font-heading text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
          Pola luka yang tampak pada skrining
        </h3>
        <FrostedGlassCard radius={20} padding="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            {result.burnDegree != null && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-orange-100 text-orange-900 border border-orange-300">
                {`Derajat ${result.burnDegree}`}
              </span>
            )}
            <span className="font-heading text-sm sm:text-base font-bold text-navy-900">
              {result.label}
            </span>
          </div>

          <p className="text-xs text-text-muted mb-2">
            Fase dan lama pemulihan belum dapat dinilai dari satu foto. Pantau perubahan dan minta
            penilaian tenaga kesehatan bila luka memburuk.
          </p>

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

      {/* First Aid Guidance Card */}
      <div>
        <h3 className="font-heading text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
          Panduan pertolongan pertama
        </h3>
        <FrostedGlassCard radius={20} padding="p-4 sm:p-5">
          {/* Recommended Do's */}
          {result.firstAid.dos && result.firstAid.dos.length > 0 && (
            <div className="mb-4">
              <h4 className="text-xs font-bold text-emerald-700 tracking-wide mb-2 flex items-center gap-1.5">
                <CheckCircleIcon size={16} className="text-emerald-600" />
                <span>TINDAKAN YANG DISARANKAN</span>
              </h4>
              <ul className="space-y-2">
                {result.firstAid.dos.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-text-body">
                    <span className="text-emerald-600 font-bold mt-0.5">•</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.firstAid.dos &&
            result.firstAid.dos.length > 0 &&
            result.firstAid.donts &&
            result.firstAid.donts.length > 0 && <hr className="border-sky-100 my-3" />}

          {/* Warnings & Myths (Don'ts) */}
          {result.firstAid.donts && result.firstAid.donts.length > 0 && (
            <div>
              <h4 className="text-xs font-bold text-rose-700 tracking-wide mb-2 flex items-center gap-1.5">
                <RemoveCircleOutlineIcon size={16} className="text-rose-600" />
                <span>HINDARI</span>
              </h4>
              <ul className="space-y-2">
                {result.firstAid.donts.map((myth, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-rose-900">
                    <span className="text-rose-500 font-bold mt-0.5">•</span>
                    <span>{myth}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(!result.firstAid.dos || result.firstAid.dos.length === 0) &&
            (!result.firstAid.donts || result.firstAid.donts.length === 0) && (
              <p className="text-xs sm:text-sm text-text-body">
                Panduan khusus belum tersedia untuk hasil ini. Minta arahan tenaga kesehatan sebelum
                merawat luka.
              </p>
            )}
        </FrostedGlassCard>
      </div>

      {/* 1-Tap Reminder Action Button */}
      <div>
        <button
          type="button"
          onClick={() => setShowReminderDialog(true)}
          className="w-full p-4 rounded-2xl bg-sky-50 hover:bg-sky-100/80 border border-sky-200 transition-all text-left flex items-center gap-3 group"
        >
          <div className="p-2.5 rounded-xl bg-navy-800 text-white shrink-0 group-hover:scale-105 transition-transform">
            <AlarmIcon size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-heading text-xs sm:text-sm font-bold text-navy-900">
              Atur pengingat rawat luka
            </h4>
            <p className="text-[11px] sm:text-xs text-text-muted mt-0.5">
              Jadwalkan alarm harian untuk membersihkan luka atau mengganti perban tepat waktu.
            </p>
          </div>
        </button>

        {reminderSavedNotice && (
          <div className="mt-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium text-center">
            {reminderSavedNotice}
          </div>
        )}
      </div>

      {/* Reminder Suggestion Dialog */}
      <ReminderSuggestionDialog
        isOpen={showReminderDialog}
        title="Perawatan luka"
        type="wound_care"
        instructions={
          result.firstAid.dos && result.firstAid.dos.length > 0
            ? result.firstAid.dos[0]
            : 'Bersihkan luka dan ganti perban secara steril.'
        }
        onClose={() => setShowReminderDialog(false)}
        onSave={handleSaveReminder}
      />
    </div>
  );
}
