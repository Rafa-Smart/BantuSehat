'use client';

import Link from 'next/link';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { AlarmIcon } from '@/presentation/components/icons';
import {
  type BpomMedicine,
  formatBrandNames,
  getDrugClassificationLabel,
} from '@/domain/entities/radar';
import { useMedicineDetail } from './use-medicine-detail';

const DISCLAIMER =
  'Data ini hanya memuat registrasi produk dari Cek BPOM. Indikasi dan dosis mengikuti label kemasan atau anjuran apoteker dan dokter.';

function MedicineFacts({ medicine }: { medicine: BpomMedicine }) {
  return (
    <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
      <div>
        <dt className="font-bold uppercase tracking-wider text-slate-500">Nomor Izin Edar (NIE)</dt>
        <dd className="mt-0.5 font-mono text-slate-800">{medicine.bpomRegistrationNumber ?? '—'}</dd>
      </div>
      <div>
        <dt className="font-bold uppercase tracking-wider text-slate-500">Izin edar berlaku s/d</dt>
        <dd className="mt-0.5 text-slate-800">{medicine.registrationExpiresAt ?? '—'}</dd>
      </div>
      <div>
        <dt className="font-bold uppercase tracking-wider text-slate-500">Golongan</dt>
        <dd className="mt-0.5 text-slate-800">{getDrugClassificationLabel(medicine.drugClass)}</dd>
      </div>
      <div>
        <dt className="font-bold uppercase tracking-wider text-slate-500">Resep</dt>
        <dd className="mt-0.5 text-slate-800">
          {medicine.isPrescriptionRequired ? 'Wajib resep dokter' : 'Tanpa resep dokter'}
        </dd>
      </div>
    </dl>
  );
}

function MedicineDetailActions({ medicine }: { medicine: BpomMedicine }) {
  const sourceUrl = medicine.sourceUrl ?? null;
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      <Link
        href={`/app/pengingat?title=${encodeURIComponent(medicine.genericName)}&dosage=${encodeURIComponent(medicine.standardDosage || '')}&from=radar`}
        className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-4 py-2 text-xs font-bold text-white hover:bg-navy-900 transition-all"
      >
        <AlarmIcon size={14} />
        <span>Buat pengingat minum</span>
      </Link>
      {sourceUrl && (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 transition-all"
        >
          <span>Lihat di Cek BPOM ↗</span>
        </a>
      )}
    </div>
  );
}

function MedicineDetailCard({ medicine }: { medicine: BpomMedicine }) {
  const title = medicine.brandNames[0] ?? medicine.genericName;
  return (
    <article className="rounded-2xl border border-sky-200 bg-white p-5 shadow-xs">
      <span className="inline-block rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-800">
        {getDrugClassificationLabel(medicine.drugClass)}
      </span>
      <h1 className="mt-2 text-xl font-bold text-navy-900">{title}</h1>
      <p className="text-sm italic text-slate-600">{medicine.genericName}</p>
      {formatBrandNames(medicine.brandNames) && (
        <p className="mt-1 text-xs text-slate-500">Merek lain: {formatBrandNames(medicine.brandNames)}</p>
      )}
      {medicine.isPrescriptionRequired && (
        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-800">
          ℞ Obat ini wajib resep dokter. Konsultasikan dengan dokter sebelum menggunakannya.
        </p>
      )}
      <MedicineFacts medicine={medicine} />
      {medicine.warnings && <p className="mt-4 text-xs text-slate-700">{medicine.warnings}</p>}
      <p className="mt-4 text-[11px] text-slate-500">{DISCLAIMER}</p>
      <MedicineDetailActions medicine={medicine} />
    </article>
  );
}

export function MedicineDetailScreen({ productRef }: { productRef: string }) {
  const state = useMedicineDetail(productRef);

  if (state.status === 'loading') {
    return <LoadingSkeleton variant="cards" label="Memuat detail obat" />;
  }
  if (state.status === 'error') {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-bold">Detail obat tidak dapat dimuat.</p>
        <p className="mt-1 text-xs">{state.message}</p>
        <Link href="/app/radar" className="mt-3 inline-block text-xs font-bold text-sky-800 underline">
          Kembali ke pencarian obat
        </Link>
      </div>
    );
  }
  return <MedicineDetailCard medicine={state.medicine} />;
}
