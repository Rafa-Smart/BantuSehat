'use client';

import { CheckCircleIcon, HealthAndSafetyIcon } from '../components/icons';
import { DeleteAccountZone } from './delete-account-zone';
import type { PatientDataRights } from './use-patient-data-rights';

interface PrivacyRightsCardProps {
  rights: PatientDataRights;
}

export function PrivacyRightsCard({ rights }: PrivacyRightsCardProps) {
  const { downloadSuccess, handleDownloadCopy } = rights;
  return (
    <section
      aria-labelledby="privacy-heading"
      className="settings-card lg:col-span-6 p-6 sm:p-7 flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <HealthAndSafetyIcon size={18} />
          </div>
          <h3 id="privacy-heading" className="text-base font-extrabold text-[#0b2d3d] tracking-tight">
            Hak Data Pasien &amp; UU PDP No. 27/2022
          </h3>
        </div>
        <p className="text-xs text-[#526e7b] mb-5 leading-relaxed">
          BantuSehat menjamin hak subjek data pasien: Anda berhak mengunduh, membawa, atau menghapus riwayat pemeriksaan medis Anda kapan pun.
        </p>

        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-3">
          <div className="flex items-start gap-2.5">
            <CheckCircleIcon size={17} className="text-emerald-700 shrink-0 mt-0.5" />
            <p className="text-xs text-emerald-950 font-medium leading-relaxed">
              Data dikirim melalui HTTPS terenkripsi dan akses riwayat pasien dibatasi ketat berdasarkan akun yang terautentikasi.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCopy}
            className="w-full py-2.5 px-4 rounded-xl bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-900 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
          >
            {downloadSuccess ? (
              <>
                <CheckCircleIcon size={15} className="text-emerald-700" />
                <span>Salinan Berhasil Disiapkan</span>
              </>
            ) : (
              <span>Unduh Salinan Rekam Medis (JSON)</span>
            )}
          </button>
        </div>
      </div>

      <DeleteAccountZone rights={rights} />
    </section>
  );
}
