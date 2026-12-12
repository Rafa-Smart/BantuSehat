import { AlertTriangleIcon } from '@/presentation/components/icons';

/** Seksi 4: kontak petugas perlindungan data. */
export function PrivacyContact() {
  return (
    <>
      {/* Seksi 4: Kontak Tim Perlindungan Data */}
      <div className="p-6 rounded-2xl bg-slate-100 border border-slate-200 text-left space-y-2">
        <div className="flex items-center gap-2">
          <AlertTriangleIcon size={16} className="text-sky-700" />
          <h3 className="text-sm font-bold text-navy-800">
            Petugas Perlindungan Data (Data Protection Officer)
          </h3>
        </div>
        <p className="text-xs text-text-muted leading-relaxed font-normal">
          Untuk menyampaikan pertanyaan, permohonan ekspor data, atau pengaduan pelanggaran privasi data,
          Anda dapat menghubungi tim legal dan kepatuhan privasi kami melalui email:
          <strong className="text-navy-800"> privasi@bantusehat.id</strong> atau melalui menu Pengaturan di aplikasi.
        </p>
      </div>
    </>
  );
}
