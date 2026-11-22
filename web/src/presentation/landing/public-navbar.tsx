'use client';

import Link from 'next/link';
import { useState } from 'react';

export interface PublicNavbarProps {
  serverStatus?: 'online' | 'offline' | 'checking';
  highContrast?: boolean;
  className?: string;
}

export function PublicNavbar({
  serverStatus = 'online',
  highContrast = false,
  className = '',
}: PublicNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header
      role="banner"
      className={`sticky top-0 z-50 w-full transition-all select-none ${
        highContrast
          ? 'bg-white border-b-2 border-text-main shadow-none'
          : 'bg-white/80 backdrop-blur-xl border-b border-white/80 shadow-xs'
      } ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-navy-800 text-white font-black text-lg flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
            H
          </div>
          <div className="flex flex-col">
            <span className="font-black text-navy-800 text-lg leading-tight tracking-tight">
              HEALTY
            </span>
            <span className="font-bold text-[10.5px] text-sky-600 leading-none">
              MediCore AI
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav aria-label="Navigasi publik" className="hidden md:flex items-center gap-6 text-[13.5px] font-semibold text-text-body">
          <a href="#fitur" className="hover:text-navy-800 transition-colors">
            Fitur
          </a>
          <a href="#cara-pakai" className="hover:text-navy-800 transition-colors">
            Cara Pakai
          </a>
          <a href="#keamanan" className="hover:text-navy-800 transition-colors">
            Keamanan
          </a>
          <a href="#faq" className="hover:text-navy-800 transition-colors">
            FAQ
          </a>
          <a href="/panduan" className="hover:text-navy-800 transition-colors">
            Panduan
          </a>
        </nav>

        {/* Actions & Server Status */}
        <div className="flex items-center gap-2.5">
          {/* Status Server HF */}
          <div
            className={`hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
              serverStatus === 'online'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                serverStatus === 'online'
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-amber-500'
              }`}
            />
            <span>{serverStatus === 'online' ? 'Sistem Aktif' : 'Pemeriksaan...'}</span>
          </div>

          {/* Unduh APK */}
          <a
            href="/apk/healty.apk"
            className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300 text-text-main hover:bg-slate-100 active:scale-[0.98] transition-all"
          >
            Unduh APK
          </a>

          {/* Buka Aplikasi (CTA Utama) */}
          <a
            href="/app"
            className="inline-flex items-center px-4 py-2 rounded-xl text-xs font-bold bg-navy-800 text-white hover:bg-navy-900 active:scale-[0.98] transition-all shadow-xs"
          >
            Buka Aplikasi
          </a>

          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            aria-label="Buka menu navigasi"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-xl border border-slate-200 text-text-main hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {mobileMenuOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </>
              ) : (
                <>
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="18" x2="20" y2="18" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Dropdown Mobile Nav */}
      {mobileMenuOpen ? (
        <div className="md:hidden border-t border-slate-200 bg-white/95 backdrop-blur-xl px-4 py-4 space-y-3">
          <nav className="flex flex-col space-y-2 text-sm font-semibold text-text-body">
            <a
              href="#fitur"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 px-2 rounded-lg hover:bg-slate-100"
            >
              Fitur
            </a>
            <a
              href="#cara-pakai"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 px-2 rounded-lg hover:bg-slate-100"
            >
              Cara Pakai
            </a>
            <a
              href="#keamanan"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 px-2 rounded-lg hover:bg-slate-100"
            >
              Keamanan
            </a>
            <a
              href="#faq"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 px-2 rounded-lg hover:bg-slate-100"
            >
              FAQ
            </a>
            <a
              href="/panduan"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 px-2 rounded-lg hover:bg-slate-100"
            >
              Panduan Lengkap
            </a>
          </nav>
          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
            <a
              href="/apk/healty.apk"
              className="w-full text-center py-2.5 rounded-xl text-xs font-bold border border-slate-300 text-text-main"
            >
              Unduh APK Android
            </a>
            <a
              href="/app"
              className="w-full text-center py-2.5 rounded-xl text-xs font-bold bg-navy-800 text-white"
            >
              Buka Aplikasi Sekarang
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
