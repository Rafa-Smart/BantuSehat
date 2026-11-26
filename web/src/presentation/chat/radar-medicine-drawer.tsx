'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { BpomMedicine, RadarFacility } from '@/domain/entities/radar';
import { RadarRepositoryImpl } from '@/data/radar/radar-repository-impl';
import {
  AlarmIcon,
  CloseIcon,
  HealthAndSafetyIcon,
  NearMeIcon,
  SpinnerIcon,
} from '@/presentation/components/icons';

export interface RadarMedicineDrawerProps {
  medicineName: string | null;
  isOpen: boolean;
  onClose: () => void;
  onSetReminder: (title: string, dosage: string) => void;
}

export function RadarMedicineDrawer({
  medicineName,
  isOpen,
  onClose,
  onSetReminder,
}: RadarMedicineDrawerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [medicines, setMedicines] = useState<BpomMedicine[]>([]);
  const [facilities, setFacilities] = useState<RadarFacility[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !medicineName) return;

    let active = true;
    const repository = new RadarRepositoryImpl();

    // Default coordinates: Jakarta Pusat (-6.1754, 106.8272) if GPS not active
    const lat = -6.1754;
    const lng = 106.8272;

    const timer = setTimeout(() => {
      if (!active) return;
      setIsLoading(true);
      setError(null);

      Promise.all([
        repository.searchMedicines({ query: medicineName, limit: 5 }),
        repository.getNearbyFacilities({
          latitude: lat,
          longitude: lng,
          radiusKm: 10,
          medicineKeywords: [medicineName],
        }),
      ])
        .then(([medResult, facResult]) => {
          if (!active) return;
          setMedicines(medResult.items);
          setFacilities(facResult.facilities.slice(0, 4));
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (!active) return;
          const msg = err instanceof Error ? err.message : 'Gagal memuat informasi apotek terdekat.';
          setError(msg);
          setIsLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, medicineName]);

  if (!isOpen) return null;

  const targetMed = medicines[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panel Radar Apotek Terdekat"
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity duration-300"
    >
      {/* Backdrop tap to close */}
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer content */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 sm:rounded-l-3xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-sky-100 bg-linear-to-r from-sky-50/80 to-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <NearMeIcon size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-navy-800">Radar Apotek & Faskes</h2>
              <p className="text-[11px] text-slate-500">Ketersediaan & Panduan BPOM</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
            aria-label="Tutup panel radar"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Target Medicine Highlight Card */}
          <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-block rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800 uppercase tracking-wider">
                  {targetMed?.drugClass ?? 'Obat Resmi BPOM'}
                </span>
                <h3 className="mt-1 text-base font-bold text-navy-800">
                  {targetMed?.brandNames?.[0] ?? medicineName}
                </h3>
                {targetMed?.genericName && (
                  <p className="text-xs text-slate-600 italic">
                    {targetMed.genericName}
                  </p>
                )}
              </div>
              <span className="text-2xl">💊</span>
            </div>

            {targetMed?.bpomRegistrationNumber && (
              <p className="mt-2 text-[11px] text-slate-500 font-mono">
                NIE: {targetMed.bpomRegistrationNumber}
              </p>
            )}

            {/* 1-Tap Set Reminder Button */}
            <div className="mt-3.5 pt-3 border-t border-sky-200/60">
              <button
                type="button"
                onClick={() => {
                  onSetReminder(
                    targetMed?.brandNames?.[0] ?? medicineName ?? '',
                    targetMed?.genericName ?? '1x sehari sesudah makan',
                  );
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-navy-900 active:scale-[0.98] transition-all shadow-xs cursor-pointer"
              >
                <AlarmIcon size={14} />
                <span>Pasang Alarm Pengingat Obat Ini</span>
              </button>
            </div>
          </div>

          {/* Loading state */}
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-10 text-slate-400">
              <SpinnerIcon size={24} className="animate-spin text-sky-600 mb-2" />
              <p className="text-xs">Mencari apotek dan faskes terdekat...</p>
            </div>
          )}

          {/* Error state */}
          {error && !isLoading && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              <p>{error}</p>
            </div>
          )}

          {/* Facilities List */}
          {!isLoading && !error && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Fasilitas Kesehatan Sekitar Anda
              </h4>

              {facilities.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-2">
                  Tidak ada faskes terdaftar dalam radius 10 km. Coba buka navigasi peta penuh.
                </p>
              ) : (
                facilities.map((fac) => (
                  <div
                    key={fac.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3.5 hover:border-sky-300 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <HealthAndSafetyIcon size={14} className="text-teal-600 shrink-0" />
                        <p className="text-xs font-bold text-navy-800 truncate">
                          {fac.name}
                        </p>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 line-clamp-1">
                        {fac.address}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {fac.type === 'hospital'
                            ? 'Rumah Sakit'
                            : fac.type === 'clinic'
                            ? 'Klinik'
                            : fac.type === 'puskesmas'
                            ? 'Puskesmas'
                            : 'Apotek'}
                        </span>
                        <span className="text-[11px] font-bold text-sky-700">
                          {fac.distanceKm != null ? `${fac.distanceKm.toFixed(1)} km` : ''}
                        </span>
                      </div>
                    </div>

                    {fac.phoneNumber && (
                      <a
                        href={`tel:${fac.phoneNumber}`}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-[11px] font-bold text-sky-800 hover:bg-sky-100 transition-colors"
                        title="Hubungi Faskes"
                      >
                        Hubungi
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer Link to Full Map */}
        <div className="border-t border-slate-100 bg-slate-50/80 p-4">
          <Link
            href={`/app/radar?query=${encodeURIComponent(medicineName ?? '')}`}
            onClick={onClose}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-sky-300 bg-white px-4 py-2.5 text-xs font-bold text-sky-800 hover:bg-sky-50 active:scale-[0.98] transition-all shadow-xs cursor-pointer"
          >
            <NearMeIcon size={14} />
            <span>Buka Navigasi Peta Lengkap</span>
          </Link>
        </div>
      </aside>
    </div>
  );
}
