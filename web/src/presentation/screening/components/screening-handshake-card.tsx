'use client';

import Link from 'next/link';
import { UiGlyph } from '../../components/ui-glyph';

export interface ScreeningHandshakeCardProps {
  handshakeSession: {
    handshakeId: string;
    pin: string;
    expiresAt: string;
    webReviewUrl?: string;
  };
  copiedSessionId: boolean;
  onCopySessionId: (handshakeId: string) => void;
  handshakeError: string | null;
}

export function ScreeningHandshakeCard({
  handshakeSession,
  copiedSessionId,
  onCopySessionId,
  handshakeError,
}: ScreeningHandshakeCardProps) {
  return (
    <div className="p-5 bg-gradient-to-br from-emerald-50 via-teal-50/40 to-white border-2 border-emerald-300 rounded-3xl text-left space-y-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100/80 px-3 py-1 rounded-full border border-emerald-300/60">
          Sesi Dokter Aktif
        </span>
        <span className="text-[11px] text-text-muted font-medium">
          Kedaluwarsa 10 Menit
        </span>
      </div>

      <div>
        <h3 className="text-sm font-extrabold text-navy-800">
          Tunjukkan PIN 4-Digit Ini ke Dokter:
        </h3>
        <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
          Dokter di fasilitas kesehatan bisa memasukkan PIN ini di halaman{' '}
          <strong className="text-emerald-800">/periksa</strong> untuk langsung membaca ringkasan ini, tanpa perlu login.
        </p>
      </div>

      {/* 4-Digit PIN Boxes */}
      <div className="flex justify-center gap-2.5 py-1">
        {handshakeSession.pin.split('').map((digit, idx) => (
          <div
            key={idx}
            className="w-13 h-14 bg-white border-2 border-emerald-600 rounded-2xl flex items-center justify-center text-2xl font-black font-mono text-emerald-800 shadow-xs"
          >
            {digit}
          </div>
        ))}
      </div>

      {/* Session ID Banner */}
      <div className="p-3 bg-white/95 rounded-2xl border border-emerald-200 text-xs flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[10px] uppercase font-bold text-text-muted block">
            ID Sesi Periksa
          </span>
          <span className="font-mono text-xs text-navy-800 truncate block">
            {handshakeSession.handshakeId}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onCopySessionId(handshakeSession.handshakeId)}
          className="shrink-0 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer transition-colors"
        >
          {copiedSessionId ? 'Tersalin! ✓' : 'Salin ID'}
        </button>
      </div>

      {handshakeError && (
        <p className="text-[11px] text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200 leading-relaxed">
          {handshakeError}
        </p>
      )}

      <div className="pt-1 flex flex-col sm:flex-row gap-2">
        <Link
          href={`/periksa?id=${encodeURIComponent(handshakeSession.handshakeId)}&pin=${encodeURIComponent(handshakeSession.pin)}`}
          target="_blank"
          className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs text-center shadow-xs flex items-center justify-center gap-1.5 transition-colors"
        >
          <UiGlyph name="health" size={15} />
          <span>Buka Portal Dokter (/periksa) &rarr;</span>
        </Link>
      </div>

      <div className="text-[10px] text-text-muted text-center pt-1 border-t border-emerald-100 flex items-center justify-center gap-1.5">
        <UiGlyph name="lock" size={13} />
        <span>Tanpa perlu login • UU PDP No. 27/2022 & Permenkes No. 24/2022</span>
      </div>
    </div>
  );
}
