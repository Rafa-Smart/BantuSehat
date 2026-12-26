import { BinoMascot } from '../components/bino-mascot';

interface DoctorHeroCardProps {
  name: string;
  specialty?: string | null;
  verified: boolean;
}

/** Sambutan portal dokter: Bino menemani, warna mengikuti tema navy aplikasi. */
export function DoctorHeroCard({ name, specialty, verified }: DoctorHeroCardProps) {
  return (
    <section className="flex items-end justify-between gap-4 overflow-hidden rounded-[28px] border border-sky-100 bg-white pl-5 pt-5 sm:pl-7 sm:pt-6">
      <div className="min-w-0 pb-5 sm:pb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
          {verified ? 'Dokter terverifikasi' : 'Ruang praktik dokter'}
        </p>
        <h2 className="mt-1 break-words text-xl font-bold text-navy-900 sm:text-2xl">Halo, {name}</h2>
        {specialty ? <p className="mt-0.5 text-sm text-text-muted">{specialty}</p> : null}
        <p className="mt-2 max-w-[48ch] text-sm leading-relaxed text-text-body">
          Bino siap membantu: tinjau permintaan pasien, atur jadwal, dan buka SOAP dari QR pasien.
        </p>
      </div>
      <BinoMascot pose="doctor" alt="Bino, maskot BantuSehat" className="mr-3 h-28 w-auto shrink-0 sm:mr-6 sm:h-36" sizes="144px" />
    </section>
  );
}
