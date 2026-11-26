import Link from 'next/link';
import { BinoMascot } from '@/presentation/components/bino-mascot';
import {
  ArrowRightIcon,
  CameraIcon,
  ChatIcon,
  DocumentIcon,
  LocationIcon,
  RefreshIcon,
} from '@/presentation/components/icons';

const situations = [
  ['01', 'Keluhan belum jelas', 'Ada yang terasa berbeda, tetapi sulit menjelaskan apa yang terjadi.'],
  ['02', 'Hasil pemeriksaan membingungkan', 'Angka dan istilah pada laporan sering perlu penjelasan yang lebih sederhana.'],
  ['03', 'Langkah berikutnya belum pasti', 'Setelah mendapat informasi, orang tetap perlu tahu ke mana harus pergi.'],
] as const;

const steps = [
  ['01', 'Pilih yang ingin dibantu', 'Mulai dari keluhan, hasil pemeriksaan, atau layanan di sekitar Anda.', 'thinking'],
  ['02', 'Berikan informasi yang relevan', 'Ceritakan gejala atau unggah berkas yang ingin Anda pahami.', 'book'],
  ['03', 'Baca dan siapkan tindak lanjut', 'Gunakan panduan awal sebagai bekal saat berbicara dengan tenaga kesehatan.', 'check'],
] as const;

export function LandingExperience() {
  return (
    <>
      <section aria-labelledby="landing-title" className="relative mx-auto grid w-full max-w-[1380px] grid-cols-1 items-center gap-8 px-4 pb-14 pt-20 sm:px-8 md:grid-cols-12 md:gap-8 md:pt-28 xl:gap-10 xl:px-14 xl:pb-24 xl:pt-32">
        <div className="landing-enter md:col-span-6 xl:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/65 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sky-700 ring-1 ring-white/90">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-600" />
            Ruang kesehatan Anda
          </span>
          <h1 id="landing-title" className="mt-7 max-w-[12ch] text-[clamp(3.25rem,5.7vw,6rem)] font-bold leading-[1.02] tracking-[-0.065em] text-navy-900">
            Mulai dari yang Anda rasakan<span className="text-sky-600">.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-[1.7] text-text-body sm:text-lg">
            BantuSehat membantu Anda memahami keluhan, membaca hasil pemeriksaan, dan menemukan layanan kesehatan. Mulai dari satu langkah yang paling Anda butuhkan.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/app" className="group inline-flex min-h-14 items-center gap-5 rounded-full bg-navy-900 py-2 pl-6 pr-2 text-sm font-semibold text-white shadow-[0_16px_35px_rgba(11,45,61,0.16)] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 active:scale-[0.98]">
              Buka aplikasi
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5"><ArrowRightIcon size={17} className="stroke-[1.6]" /></span>
            </Link>
            <Link href="#cara-pakai" className="inline-flex min-h-14 items-center rounded-full px-3 text-sm font-semibold text-navy-800 transition-colors duration-500 hover:bg-white/70 sm:px-6">Lihat cara kerja</Link>
          </div>
          <p className="mt-8 max-w-lg border-l-2 border-sky-300/80 pl-4 text-xs leading-relaxed text-text-muted sm:text-sm">
            Hasil BantuSehat adalah panduan awal, bukan diagnosis. Untuk keadaan darurat, hubungi <Link href="/sos" className="font-bold text-rose-700 underline underline-offset-4">119</Link>.
          </p>
        </div>

        <div className="landing-enter-delayed relative md:col-span-6 xl:col-span-5">
          <div className="mx-auto flex min-h-[390px] max-w-[560px] items-end justify-center sm:min-h-[470px] lg:min-h-[540px]">
            <BinoMascot pose="waving" alt="Bino, karakter BantuSehat, melambaikan tangan" preload className="bino-hero-wave h-[350px] w-auto max-w-full drop-shadow-[0_22px_22px_rgba(20,90,130,0.12)] sm:h-[430px] lg:h-[505px]" sizes="(max-width: 640px) 340px, (max-width: 1024px) 430px, 505px" />
          </div>
        </div>
      </section>

      <section aria-labelledby="problem-title" className="relative mx-auto grid max-w-[1440px] gap-10 px-5 py-20 sm:px-8 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-16 md:py-28 xl:px-14">
        <div className="relative flex flex-col items-start">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-700">Titik awal</span>
          <h2 id="problem-title" className="mt-4 max-w-[13ch] text-[clamp(2.5rem,4.6vw,4.8rem)] font-bold leading-[1.05] tracking-[-0.065em] text-navy-900">Saat kesehatan terasa membingungkan.</h2>
          <p className="mt-6 max-w-md text-base leading-[1.75] text-text-body">Tidak semua pertanyaan harus dimulai dengan istilah medis. Mulai saja dari hal yang Anda alami.</p>
          <BinoMascot pose="thinking" alt="Bino sedang berpikir" className="mt-8 h-36 w-auto self-end sm:h-44 md:mt-auto md:h-52" sizes="(max-width: 768px) 176px, 208px" />
        </div>
        <div className="self-center border-t border-sky-200/90">
          {situations.map(([number, title, detail]) => (
            <div key={number} className="grid gap-3 border-b border-sky-200/90 py-7 sm:grid-cols-[3rem_minmax(0,1fr)] sm:gap-6 sm:py-9">
              <span className="text-xs font-bold tracking-[0.15em] text-sky-700">{number}</span>
              <div><h3 className="max-w-md text-xl font-bold tracking-[-0.035em] text-navy-900 sm:text-2xl">{title}</h3><p className="mt-2 max-w-lg text-sm leading-[1.7] text-text-body">{detail}</p></div>
            </div>
          ))}
          <p className="pt-6 text-xs font-semibold uppercase tracking-[0.14em] text-sky-700">BantuSehat membantu Anda memulai dari sini.</p>
        </div>
      </section>

      <section id="cara-pakai" aria-labelledby="how-title" className="mx-auto max-w-[1440px] px-4 py-20 sm:px-8 md:py-28 xl:px-14">
        <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
          <div><span className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-700">Cara kerja</span><h2 id="how-title" className="mt-4 max-w-[15ch] text-[clamp(2.5rem,4.6vw,4.8rem)] font-bold leading-[1.06] tracking-[-0.06em] text-navy-900">Dari pertanyaan pertama ke langkah berikutnya.</h2></div>
          <p className="max-w-sm text-sm leading-[1.75] text-text-body">Anda menentukan titik awalnya. BantuSehat membantu merapikan informasi agar lebih mudah dipahami.</p>
        </div>
        <div className="grid gap-3 rounded-[38px] bg-white/70 p-2 ring-1 ring-white/90 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-8">
          <div className="rounded-[31px] bg-navy-900 p-6 text-white sm:p-9 lg:p-11">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-300">Satu alur yang masuk akal</span>
            <div className="mt-7 divide-y divide-white/15">
              {steps.map(([number, title, detail]) => (
                <div key={number} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 py-6 first:pt-0 sm:gap-5">
                  <span className="pt-1 text-xs font-bold text-sky-300">{number}</span>
                  <div><h3 className="text-xl font-bold tracking-[-0.03em]">{title}</h3><p className="mt-2 max-w-md text-sm leading-[1.7] text-white/70">{detail}</p></div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative flex min-h-[360px] flex-col overflow-hidden rounded-[31px] bg-[#dbeef8] p-6 sm:min-h-[440px] sm:p-9 lg:min-h-[520px]">
            <div className="relative z-10 max-w-xs"><span className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-700">Contoh penggunaan</span><p className="mt-3 text-2xl font-bold leading-tight tracking-[-0.04em] text-navy-900">Punya hasil lab yang belum Anda pahami?</p><p className="mt-3 text-sm leading-[1.7] text-text-body">Unggah hasilnya, baca ringkasan awal, lalu simpan poin yang ingin ditanyakan saat konsultasi.</p></div>
            <BinoMascot pose="clipboard" alt="Bino membawa catatan" className="absolute bottom-0 right-0 h-[230px] w-auto sm:h-[300px] lg:h-[350px]" sizes="(max-width: 640px) 230px, 350px" />
            <Link href="/app/pindai" className="relative z-10 mt-auto inline-flex min-h-12 w-fit items-center gap-3 rounded-full bg-white px-5 py-3 text-sm font-bold text-navy-900 shadow-[0_10px_28px_rgba(23,78,105,0.08)] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5">Lihat fitur pindai <ArrowRightIcon size={16} /></Link>
          </div>
        </div>
      </section>

      <section id="fitur" aria-labelledby="features-title" className="bg-white/40 py-20 md:py-24">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 xl:px-14">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:items-end">
            <div><span className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-700">Fitur BantuSehat</span><h2 id="features-title" className="mt-4 max-w-[13ch] text-[clamp(2.5rem,4.5vw,4.6rem)] font-bold leading-[1.07] tracking-[-0.06em] text-navy-900">Pilih bantuan yang Anda perlukan.</h2></div>
            <p className="max-w-xl text-base leading-relaxed text-text-body lg:justify-self-end">Ada tempat untuk bertanya, memahami berkas, menyimpan catatan, dan mencari layanan. Pilih sesuai kebutuhan saat ini.</p>
          </div>
          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12 xl:gap-5">
            <Link href="/app/chat" className="group relative flex min-h-[390px] flex-col justify-between overflow-hidden rounded-[32px] bg-gradient-to-br from-navy-900 to-[#16536c] p-7 text-white ring-[5px] ring-white/70 transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-1 md:col-span-2 xl:col-span-6 xl:min-h-[360px] xl:p-10">
              <ChatIcon size={28} className="relative z-10 stroke-[1.35] text-sky-300" /><BinoMascot pose="chat" className="pointer-events-none absolute right-4 top-3 h-28 w-auto opacity-95 sm:h-44" sizes="176px" />
              <div className="relative z-10 mt-32 sm:mt-28 xl:mt-0"><span className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-300">01 / Percakapan</span><h3 className="mt-3 text-3xl font-bold tracking-[-0.04em] sm:text-4xl">Ceritakan keluhan Anda.</h3><p className="mt-3 max-w-md text-sm leading-relaxed text-white/75">Tulis gejala dan pertanyaan Anda. BantuSehat membantu menyusun panduan awal yang bisa Anda pahami.</p><span className="mt-7 inline-flex items-center gap-3 text-sm font-semibold">Mulai percakapan <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-1"><ArrowRightIcon size={16} className="stroke-[1.5]" /></span></span></div>
            </Link>
            <Link href="/app/pindai" className="group relative flex min-h-[320px] flex-col justify-between overflow-hidden rounded-[32px] bg-[#dcecf5]/80 p-7 ring-[5px] ring-white/70 transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-1 xl:col-span-3 xl:min-h-[360px] xl:p-8"><CameraIcon size={27} className="relative z-10 stroke-[1.35] text-sky-700" /><BinoMascot pose="lab" className="pointer-events-none absolute right-1 top-2 h-20 w-auto opacity-90 sm:h-28 xl:h-32" sizes="128px" /><div className="relative z-10 mt-24 sm:mt-20 xl:mt-0"><span className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-700">02 / Pindai</span><h3 className="mt-3 text-2xl font-bold tracking-[-0.04em] text-navy-900">Baca hasil pemeriksaan.</h3><p className="mt-3 text-sm leading-relaxed text-text-body">Unggah hasil lab, foto kulit, atau luka untuk melihat ringkasan awal.</p><ArrowRightIcon size={18} className="mt-6 stroke-[1.5] text-sky-700 transition-transform group-hover:translate-x-1" /></div></Link>
            <Link href="/app/radar" className="group relative flex min-h-[320px] flex-col justify-between overflow-hidden rounded-[32px] bg-[#eaf3f9]/90 p-7 ring-[5px] ring-white/70 transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-1 xl:col-span-3 xl:min-h-[360px] xl:p-8"><LocationIcon size={27} className="relative z-10 stroke-[1.35] text-sky-700" /><BinoMascot pose="search" className="pointer-events-none absolute right-1 top-2 h-20 w-auto opacity-90 sm:h-28 xl:h-32" sizes="128px" /><div className="relative z-10 mt-24 sm:mt-20 xl:mt-0"><span className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-700">03 / Sekitar Anda</span><h3 className="mt-3 text-2xl font-bold tracking-[-0.04em] text-navy-900">Temukan layanan.</h3><p className="mt-3 text-sm leading-relaxed text-text-body">Cari fasilitas kesehatan di sekitar lokasi dan informasi obat.</p><ArrowRightIcon size={18} className="mt-6 stroke-[1.5] text-sky-700 transition-transform group-hover:translate-x-1" /></div></Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-text-body"><span className="text-xs font-bold uppercase tracking-[0.16em] text-text-muted">Juga tersedia</span><Link href="/app/skrining" className="hover:text-navy-900">Skrining awal</Link><Link href="/app/catatan" className="inline-flex items-center gap-1.5 hover:text-navy-900"><DocumentIcon size={16} className="stroke-[1.5]" /> Catatan kesehatan</Link><Link href="/app/pengingat" className="inline-flex items-center gap-1.5 hover:text-navy-900"><RefreshIcon size={16} className="stroke-[1.5]" /> Pengingat</Link></div>
        </div>
      </section>

      <section id="dokter" aria-labelledby="doctor-title" className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 md:py-20 xl:px-14">
        <div className="grid overflow-hidden rounded-[38px] bg-[#e7f3fb] ring-[6px] ring-white/60 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-20">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-700">Saat bertemu dokter</span>
            <h2 id="doctor-title" className="mt-4 max-w-[13ch] text-[clamp(2.4rem,4.2vw,4.4rem)] font-bold leading-[1.07] tracking-[-0.06em] text-navy-900">Cerita kesehatan Anda lebih siap dibawa.</h2>
            <p className="mt-5 max-w-lg text-sm leading-[1.8] text-text-body sm:text-base">Catatan membantu Anda mengingat hal penting. Jika sedang bersama dokter, Anda dapat membuka sesi berbagi dengan ID dan PIN yang berlaku selama sesi aktif.</p>
            <div className="mt-8 flex flex-wrap gap-3 text-xs font-semibold text-navy-800"><span className="rounded-full bg-white/75 px-4 py-2.5">Catatan kesehatan</span><span className="rounded-full bg-white/75 px-4 py-2.5">Akses sesi dengan PIN</span></div>
            <Link href="/periksa" className="group mt-9 inline-flex min-h-12 items-center gap-3 rounded-full bg-navy-900 py-1.5 pl-5 pr-1.5 text-sm font-semibold text-white transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5">Lihat portal dokter<span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 group-hover:translate-x-0.5"><ArrowRightIcon size={16} /></span></Link>
          </div>
          <div className="relative flex min-h-[280px] items-end justify-center bg-[radial-gradient(circle_at_50%_70%,#ffffff_0%,#d6eaf7_72%)] lg:min-h-[520px]">
            <BinoMascot pose="doctor" alt="Bino mengenakan stetoskop" className="h-[270px] w-auto drop-shadow-[0_20px_24px_rgba(18,75,105,0.11)] sm:h-[350px] lg:h-[450px]" sizes="(max-width: 640px) 270px, (max-width: 1024px) 350px, 450px" />
          </div>
        </div>
      </section>

      <section id="keamanan" aria-labelledby="care-title" className="mx-3 rounded-[36px] bg-navy-900 px-5 py-20 text-white sm:mx-6 sm:px-10 lg:rounded-[48px] lg:py-28">
        <div className="mx-auto grid max-w-[1300px] gap-10 lg:grid-cols-2 lg:items-end"><div><span className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">Penting untuk diketahui</span><h2 id="care-title" className="mt-5 max-w-[13ch] text-[clamp(2.5rem,4.5vw,4.6rem)] font-bold leading-[1.08] tracking-[-0.06em]">Teknologi membantu. Tenaga kesehatan tetap utama.</h2></div><div className="lg:pb-2"><BinoMascot pose="heart" className="mb-4 h-28 w-auto opacity-95" sizes="112px" /><p className="max-w-xl text-base leading-[1.8] text-white/75">BantuSehat membantu Anda menyiapkan informasi dan memahami langkah awal. Hasilnya dapat keliru atau belum lengkap. Jangan menunda pemeriksaan jika gejala memburuk atau terasa darurat.</p><div className="mt-8 flex flex-wrap gap-3"><Link href="/disclaimer-medis" className="rounded-full bg-white px-5 py-3 text-xs font-bold text-navy-900 transition-transform hover:-translate-y-0.5">Baca batasan medis</Link><Link href="/privasi" className="rounded-full px-5 py-3 text-xs font-bold text-white ring-1 ring-white/25 transition-colors hover:bg-white/10">Cara kami menjaga data</Link></div></div></div>
      </section>

      <section id="faq" aria-labelledby="faq-title" className="mx-auto grid max-w-[1440px] gap-10 px-5 py-24 sm:px-8 md:py-32 lg:grid-cols-[0.75fr_1.25fr] xl:px-14"><div><span className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-700">Pertanyaan singkat</span><h2 id="faq-title" className="mt-4 text-[clamp(2.4rem,4vw,4rem)] font-bold leading-[1.08] tracking-[-0.06em] text-navy-900">Sebelum Anda mulai.</h2></div><div><BinoMascot pose="book" className="mb-3 ml-auto h-24 w-auto" sizes="96px" /><div className="divide-y divide-sky-200/80 border-y border-sky-200/80"><details className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-navy-900">Apakah BantuSehat menggantikan dokter?<span className="text-xl font-light transition-transform duration-500 group-open:rotate-45">+</span></summary><p className="mt-3 max-w-xl text-sm leading-relaxed text-text-body">Tidak. BantuSehat memberi panduan awal. Diagnosis dan keputusan perawatan perlu dibahas dengan tenaga kesehatan.</p></details><details className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-navy-900">Apa yang bisa saya pindai?<span className="text-xl font-light transition-transform duration-500 group-open:rotate-45">+</span></summary><p className="mt-3 max-w-xl text-sm leading-relaxed text-text-body">Hasil laboratorium, foto kulit, dan foto luka. Kualitas hasil bergantung pada informasi dan gambar yang Anda berikan.</p></details><details className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-navy-900">Bagaimana jika saya butuh bantuan segera?<span className="text-xl font-light transition-transform duration-500 group-open:rotate-45">+</span></summary><p className="mt-3 max-w-xl text-sm leading-relaxed text-text-body">Buka halaman darurat atau hubungi 119. Layanan darurat dapat diakses tanpa masuk ke akun BantuSehat.</p></details></div></div></section>
      <section aria-labelledby="closing-title" className="mx-auto max-w-[1440px] px-4 pb-24 pt-4 sm:px-8 md:pb-32 xl:px-14">
        <div className="relative grid items-center gap-3 overflow-hidden rounded-[36px] bg-white/75 px-7 py-9 ring-1 ring-white/90 sm:px-10 md:grid-cols-[minmax(0,1fr)_auto] md:gap-8 md:py-11">
          <div><span className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-700">Mulai kapan saja</span><h2 id="closing-title" className="mt-3 max-w-[18ch] text-[clamp(2rem,3.5vw,3.7rem)] font-bold leading-[1.08] tracking-[-0.055em] text-navy-900">Mulai dari satu pertanyaan yang Anda punya.</h2><p className="mt-3 max-w-lg text-sm leading-[1.7] text-text-body">Pilih fitur yang paling sesuai. Anda bisa melihat batasan tiap hasil sebelum mengambil keputusan.</p></div>
          <div className="flex items-center justify-between gap-2 md:gap-8"><Link href="/app" className="group inline-flex min-h-12 shrink-0 items-center gap-3 rounded-full bg-navy-900 py-1.5 pl-5 pr-1.5 text-sm font-semibold text-white transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5">Buka aplikasi<span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 group-hover:translate-x-0.5"><ArrowRightIcon size={16} /></span></Link><BinoMascot pose="happy" className="h-24 w-auto sm:h-28" sizes="112px" /></div>
        </div>
      </section>
    </>
  );
}
