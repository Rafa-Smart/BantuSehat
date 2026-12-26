import { AlertTriangleIcon, ArrowRightIcon, PhoneIcon } from '@/presentation/components/icons';

/** Kotak peringatan darurat di atas halaman disclaimer: selalu tampil lebih dulu. */
export function DisclaimerEmergency() {
  return (
    <section aria-labelledby="darurat-title" className="space-y-3 rounded-[28px] border-2 border-rose-300 bg-rose-50 p-5 sm:p-7">
      <div className="flex items-center gap-2.5 text-rose-800">
        <AlertTriangleIcon size={22} className="shrink-0 text-rose-600" />
        <h2 id="darurat-title" className="text-base font-extrabold uppercase tracking-wide sm:text-lg">
          Protokol Kegawatdaruratan 119
        </h2>
      </div>
      <p className="text-sm leading-relaxed text-rose-950 sm:text-[15px]">
        Aplikasi ini <strong>TIDAK DIRANCANG</strong> untuk menangani situasi gawat darurat yang mengancam nyawa.
        Jika Anda, anggota keluarga, atau orang di sekitar mengalami nyeri dada menjalar, sesak napas berat,
        hilang kesadaran mendadak, tanda stroke (kelemahan sebelah anggota gerak / bicara pelo), kejang,
        atau perdarahan hebat, <strong>SEGERA HUBUNGI 119</strong> atau kunjungi{' '}
        <strong>Instalasi Gawat Darurat (IGD)</strong> rumah sakit terdekat detik ini juga.
      </p>
      <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap">
        <a
          href="tel:119"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
        >
          <PhoneIcon size={16} />
          <span>Panggil 119 Sekarang</span>
        </a>
        <a
          href="/sos"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-sm font-bold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
        >
          <span>Buka Rute &amp; Kontak Darurat</span>
          <ArrowRightIcon size={16} />
        </a>
      </div>
    </section>
  );
}
