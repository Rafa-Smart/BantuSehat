import { BrandMark } from '../components/brand-mark';

export function MedicalProfileOnboardingAside() {
  return (
    <aside className="rounded-2xl bg-navy-900 p-4 text-white sm:p-6 lg:sticky lg:top-5">
      <div className="flex items-center gap-2 text-sm font-bold">
        <BrandMark className="size-9 shrink-0" /> BantuSehat
      </div>
      <h2 className="mt-4 text-lg font-bold">Profil kesehatan</h2>
      <p className="mt-1 text-sm leading-relaxed text-sky-100">
        Lengkapi informasi yang ingin Anda sertakan dalam ringkasan medis.
      </p>
      <ul className="mt-5 hidden space-y-3 border-t border-white/20 pt-4 text-sm text-sky-100 lg:block">
        <li>Data pribadi</li>
        <li>Kontak dan keamanan</li>
        <li>Riwayat kesehatan</li>
      </ul>
    </aside>
  );
}
