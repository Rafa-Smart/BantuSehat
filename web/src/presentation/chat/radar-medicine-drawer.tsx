'use client';

import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { BpomMedicine, RadarFacility } from '@/domain/entities/radar';
import { RadarRepositoryImpl } from '@/composition/radar';
import { FindNearbyFacilitiesUseCase } from '@/domain/usecases/find-nearby-facilities';
import { GeocodeAddressUseCase } from '@/domain/usecases/geocode-address';
import { AlarmIcon, CloseIcon, HealthAndSafetyIcon, NearMeIcon } from '@/presentation/components/icons';
import { useRadarFacilities } from '../radar/use-radar-facilities';
import { useRadarLocation } from '../radar/use-radar-location';

export interface RadarMedicineDrawerProps {
  medicineName: string | null;
  isOpen: boolean;
  onClose: () => void;
  onSetReminder: (title: string, dosage: string) => void;
}

function RadarMedicineHighlightCard({ medicine, medicineName, onSetReminder }: { medicine: BpomMedicine | undefined; medicineName: string | null; onSetReminder: RadarMedicineDrawerProps['onSetReminder'] }) {
  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-block rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800 uppercase tracking-wider">{medicine?.drugClass ?? 'Obat Resmi BPOM'}</span>
          <h3 className="mt-1 text-base font-bold text-navy-800">{medicine?.brandNames?.[0] ?? medicineName}</h3>
          {medicine?.genericName && <p className="text-xs text-slate-600 italic">{medicine.genericName}</p>}
        </div>
        <span className="text-2xl">💊</span>
      </div>
      {medicine?.bpomRegistrationNumber && <p className="mt-2 text-[11px] text-slate-500 font-mono">NIE: {medicine.bpomRegistrationNumber}</p>}
      <div className="mt-3.5 pt-3 border-t border-sky-200/60">
        <button type="button" onClick={() => onSetReminder(medicine?.brandNames?.[0] ?? medicineName ?? '', medicine?.genericName ?? '1x sehari sesudah makan')} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-navy-900 active:scale-[0.98] transition-all shadow-xs cursor-pointer">
          <AlarmIcon size={14} /><span>Pasang Alarm Pengingat Obat Ini</span>
        </button>
      </div>
    </div>
  );
}

function RadarFacilitiesList({ facilities, isLoading, error }: { facilities: RadarFacility[]; isLoading: boolean; error: string | null }) {
  if (isLoading) return <LoadingSkeleton variant="list" label="Mencari apotek dan faskes terdekat" />;
  if (error) return <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800"><p>{error}</p></div>;
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Fasilitas Kesehatan Sekitar Anda</h4>
      {facilities.length === 0 ? (
        <p className="text-xs text-slate-500 italic py-2">Tidak ada faskes terdaftar dalam radius 10 km. Coba buka navigasi peta penuh.</p>
      ) : facilities.map((fac) => (
        <div key={fac.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3.5 hover:border-sky-300 transition-colors">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5"><HealthAndSafetyIcon size={14} className="text-teal-600 shrink-0" /><p className="text-xs font-bold text-navy-800 truncate">{fac.name}</p></div>
            <p className="mt-1 text-[11px] text-slate-500 line-clamp-1">{fac.address}</p>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{fac.type === 'hospital' ? 'Rumah Sakit' : fac.type === 'clinic' ? 'Klinik' : fac.type === 'puskesmas' ? 'Puskesmas' : 'Apotek'}</span>
              <span className="text-[11px] font-bold text-sky-700">{fac.distanceKm != null ? `${fac.distanceKm.toFixed(1)} km` : ''}</span>
            </div>
          </div>
          {fac.phoneNumber && <a href={`tel:${fac.phoneNumber}`} className="inline-flex h-8 items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-[11px] font-bold text-sky-800 hover:bg-sky-100 transition-colors" title="Hubungi Faskes">Hubungi</a>}
        </div>
      ))}
    </div>
  );
}

export function RadarMedicineDrawer(props: RadarMedicineDrawerProps) {
  if (!props.isOpen) return null;
  return <OpenRadarMedicineDrawer {...props} />;
}

function OpenRadarMedicineDrawer({ medicineName, onClose, onSetReminder }: RadarMedicineDrawerProps) {
  const repo = useMemo(() => new RadarRepositoryImpl(), []);
  const geocode = useMemo(() => new GeocodeAddressUseCase(repo), [repo]);
  const findNearby = useMemo(() => new FindNearbyFacilitiesUseCase(repo), [repo]);
  const location = useRadarLocation(geocode);
  const radar = useRadarFacilities(findNearby, location.coords, 10);
  const [product, setProduct] = useState<{ query: string; medicine?: BpomMedicine } | null>(null);

  useEffect(() => {
    if (!medicineName) return;
    let active = true;
    void repo.searchMedicines({ query: medicineName, limit: 5 }).then(
      ({ items }) => { if (active) setProduct({ query: medicineName, medicine: items[0] }); },
      () => { if (active) setProduct({ query: medicineName }); },
    );
    return () => { active = false; };
  }, [medicineName, repo]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Panel Radar Apotek Terdekat" className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity duration-300">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 sm:rounded-l-3xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-sky-100 bg-linear-to-r from-sky-50/80 to-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700"><NearMeIcon size={18} /></div>
            <div><h2 className="text-sm font-bold text-navy-800">Radar Apotek & Faskes</h2><p className="text-[11px] text-slate-500">Ketersediaan & Panduan BPOM</p></div>
          </div>
          <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer" aria-label="Tutup panel radar"><CloseIcon size={16} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <RadarMedicineHighlightCard medicine={product?.query === medicineName ? product.medicine : undefined} medicineName={medicineName} onSetReminder={onSetReminder} />
          <RadarFacilitiesList facilities={radar.facilities.slice(0, 4)} isLoading={location.isLocating || radar.isLoadingFacilities} error={location.geocodeError ?? radar.facilitiesError} />
        </div>
        <div className="border-t border-slate-100 bg-slate-50/80 p-4">
          <Link href={`/app/radar?query=${encodeURIComponent(medicineName ?? '')}`} onClick={onClose} className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-sky-300 bg-white px-4 py-2.5 text-xs font-bold text-sky-800 hover:bg-sky-50 active:scale-[0.98] transition-all shadow-xs cursor-pointer">
            <NearMeIcon size={14} /><span>Buka Navigasi Peta Lengkap</span>
          </Link>
        </div>
      </aside>
    </div>
  );
}
