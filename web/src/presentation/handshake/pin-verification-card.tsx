'use client';

import { useState, useRef, useEffect, type ChangeEvent, type KeyboardEvent, type ClipboardEvent } from 'react';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import { BinoMascot } from '../components/bino-mascot';

export interface PinVerificationCardProps {
  initialSessionId?: string;
  initialPin?: string;
  isLoading: boolean;
  errorMessage?: string | null;
  onVerify: (sessionId: string, pin: string) => void;
}

export function PinVerificationCard({
  initialSessionId = '',
  initialPin = '',
  isLoading,
  errorMessage,
  onVerify,
}: PinVerificationCardProps) {
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [digits, setDigits] = useState<string[]>(() =>
    initialPin && initialPin.length === 4 ? initialPin.split('') : ['', '', '', ''],
  );
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const sessionInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!initialSessionId) sessionInputRef.current?.focus();
    else if (!initialPin) inputRefs.current[0]?.focus();
  }, [initialSessionId, initialPin]);

  const handleDigitChange = (index: number, e: ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '');
    if (!val) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    const char = val.slice(-1);
    const next = [...digits];
    next[index] = char;
    setDigits(next);

    // Auto advance
    if (index < 3 && char) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto submit if all 4 digits filled
    const fullPin = next.join('');
    if (fullPin.length === 4 && sessionId.trim()) {
      onVerify(sessionId.trim(), fullPin);
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePinPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (!pasted) return;
    e.preventDefault();
    const next = [...digits];
    pasted.split('').forEach((digit, index) => { next[index] = digit; });
    setDigits(next);
    inputRefs.current[Math.min(pasted.length, 3)]?.focus();
    if (next.join('').length === 4 && sessionId.trim()) onVerify(sessionId.trim(), next.join(''));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pin = digits.join('');
    if (sessionId.trim() && pin.length === 4) {
      onVerify(sessionId.trim(), pin);
    }
  };

  return (
    <FrostedGlassCard radius={32} padding="p-1.5" className="w-full bg-white/70 ring-1 ring-white/95 shadow-[0_30px_80px_rgba(19,73,98,0.12)]">
      <div className="rounded-[27px] bg-white/90 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] sm:p-8 lg:p-10">
        <div className="flex items-start justify-between gap-5">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-700">Langkah 01 / Verifikasi</span>
            <h2 className="mt-2 text-2xl font-bold leading-tight tracking-[-0.045em] text-navy-900 sm:text-[2rem]">Buka sesi pasien</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-text-body">Gunakan ID sesi dan PIN yang ditunjukkan pasien. Akses ini hanya berlaku selama sesi aktif.</p>
          </div>
          <span className="hidden h-20 w-20 shrink-0 items-end justify-center rounded-[22px] bg-sky-100/80 ring-1 ring-white sm:flex"><BinoMascot pose="checklist" className="h-[76px] w-auto" sizes="76px" /></span>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div>
            <label htmlFor="doctor-session-id" className="mb-2 block text-xs font-bold text-navy-800">ID sesi periksa</label>
            <input id="doctor-session-id" ref={sessionInputRef} type="text" value={sessionId} onChange={(e) => setSessionId(e.target.value)} placeholder="Tempel ID sesi dari pasien" autoComplete="off" className="min-h-12 w-full rounded-2xl bg-sky-50/70 px-4 font-mono text-sm text-navy-900 outline-none ring-1 ring-sky-200/90 transition-[box-shadow,background-color] duration-300 focus:bg-white focus:ring-2 focus:ring-sky-600" required />
            <p className="mt-2 text-xs text-text-muted">ID tersedia di layar sesi dokter pada ponsel pasien.</p>
          </div>

          <div>
            <p id="doctor-pin-label" className="mb-2 text-xs font-bold text-navy-800">PIN 4 digit</p>
            <div role="group" aria-labelledby="doctor-pin-label" className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {digits.map((digit, idx) => (
                <input key={idx} ref={(el) => { inputRefs.current[idx] = el; }} aria-label={`Digit PIN ${idx + 1}`} type="text" inputMode="numeric" autoComplete={idx === 0 ? 'one-time-code' : 'off'} maxLength={1} value={digit} onChange={(e) => handleDigitChange(idx, e)} onKeyDown={(e) => handleKeyDown(idx, e)} onPaste={handlePinPaste} className="h-14 min-w-0 w-full rounded-2xl bg-sky-50/70 text-center font-mono text-2xl font-bold text-navy-900 outline-none ring-1 ring-sky-200/90 transition-[box-shadow,background-color] duration-300 focus:bg-white focus:ring-2 focus:ring-sky-600" />
              ))}
            </div>
          </div>

          {errorMessage && <div role="alert" className="rounded-2xl bg-rose-50 p-3 text-sm font-medium text-rose-800 ring-1 ring-rose-200">{errorMessage}</div>}

          <button type="submit" disabled={isLoading || !sessionId.trim() || digits.join('').length !== 4} className="group flex min-h-13 w-full items-center justify-between rounded-full bg-navy-900 py-1.5 pl-5 pr-1.5 text-sm font-bold text-white transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:bg-navy-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0">
            <span>{isLoading ? 'Memverifikasi sesi...' : 'Buka ringkasan pasien'}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 group-hover:translate-x-0.5" aria-hidden>→</span>
          </button>
        </form>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-sky-100 pt-4 text-[11px] text-text-muted"><span>Akses terbatas untuk pemeriksaan bersama</span><span>Maksimal 5 percobaan PIN</span></div>
      </div>
    </FrostedGlassCard>
  );
}
