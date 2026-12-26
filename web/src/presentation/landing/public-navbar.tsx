'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRightIcon } from '@/presentation/components/icons';
import { BrandMark } from '@/presentation/components/brand-mark';

export interface PublicNavbarProps {
  serverStatus?: 'online' | 'offline' | 'checking';
  highContrast?: boolean;
  className?: string;
}

const links = [
  { label: 'Fitur', href: '/#fitur' },
  { label: 'Cara kerja', href: '/#cara-pakai' },
  { label: 'Batasan medis', href: '/#keamanan' },
  { label: 'Panduan', href: '/panduan' },
  { label: 'Unduh Android', href: '/unduh' },
];

export function PublicNavbar({ highContrast = false, className = '' }: PublicNavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header role="banner" className={`sticky top-3 z-40 mx-auto w-[calc(100%-24px)] max-w-[1380px] rounded-[26px] ring-1 sm:top-5 sm:w-[calc(100%-40px)] ${highContrast ? 'bg-white ring-navy-900' : 'bg-white/85 ring-white/90 backdrop-blur-xl shadow-[0_18px_55px_rgba(29,83,101,0.09)]'} ${className}`}>
      <div className="flex min-h-[70px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="BantuSehat, beranda" className="flex shrink-0 items-center gap-3">
          <BrandMark className="h-10 w-10 ring-1 ring-sky-100" />
          <span className="text-[17px] font-bold tracking-[-0.05em] text-navy-900">BantuSehat</span>
        </Link>
        <nav aria-label="Navigasi publik" className="hidden items-center gap-7 lg:flex">
          {links.map(({ label, href }) => <Link key={href} href={href} className="whitespace-nowrap text-sm font-medium text-text-body transition-colors duration-300 hover:text-navy-900">{label}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/komunitas" className="hidden rounded-full bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800 transition-colors hover:bg-teal-100 lg:inline-flex">Komunitas</Link>
          <Link
            href="/masuk"
            className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 text-xs font-bold text-navy-800 hover:text-sky-600 transition-colors rounded-xl"
          >
            Masuk
          </Link>
          <Link
            href="/daftar"
            className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 transition-colors rounded-full"
          >
            Daftar
          </Link>
          <Link href="/app" aria-label="Buka aplikasi" className="group hidden min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-navy-900 py-1.5 pl-4 pr-1.5 text-xs font-semibold text-white transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 min-[360px]:inline-flex sm:pl-5">
            <span>Buka aplikasi</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15"><ArrowRightIcon size={14} className="stroke-[1.5]" /></span>
          </Link>
          <button type="button" aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'} aria-expanded={menuOpen} aria-controls="public-mobile-menu" onClick={() => setMenuOpen((open) => !open)} className="relative flex h-10 w-10 items-center justify-center rounded-full text-navy-900 ring-1 ring-sky-200/70 lg:hidden">
            <span className={`absolute h-px w-5 bg-current transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${menuOpen ? 'rotate-45' : '-translate-y-[3px]'}`} />
            <span className={`absolute h-px w-5 bg-current transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${menuOpen ? '-rotate-45' : 'translate-y-[3px]'}`} />
          </button>
        </div>
      </div>
      <div id="public-mobile-menu" inert={!menuOpen} className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] lg:hidden ${menuOpen ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <nav aria-label="Menu publik" className="flex flex-col gap-1 px-4 pb-5 pt-2 sm:px-6">
            <Link href="/app" onClick={() => setMenuOpen(false)} className="rounded-2xl bg-navy-900 px-4 py-3 text-sm font-semibold text-white">Buka aplikasi</Link>
            <Link href="/komunitas" onClick={() => setMenuOpen(false)} className="rounded-2xl bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-800">Komunitas</Link>
            {links.map(({ label, href }) => <Link key={href} href={href} onClick={() => setMenuOpen(false)} className="rounded-2xl px-4 py-3 text-sm font-semibold text-navy-900 transition-colors hover:bg-sky-50">{label}</Link>)}
            <div className="my-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2">
              <Link
                href="/masuk"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center rounded-2xl bg-slate-100 px-4 py-3 text-center text-sm font-bold text-navy-900 hover:bg-slate-200"
              >
                Masuk
              </Link>
              <Link
                href="/daftar"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center rounded-2xl bg-sky-600 px-4 py-3 text-center text-sm font-bold text-white hover:bg-sky-700"
              >
                Daftar
              </Link>
            </div>
            <Link href="/sos" onClick={() => setMenuOpen(false)} className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">Bantuan darurat 119</Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
