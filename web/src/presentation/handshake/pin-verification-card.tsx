'use client';

import { useState, useRef, useEffect, type ChangeEvent, type KeyboardEvent } from 'react';
import { FrostedGlassCard } from '../components/frosted-glass-card';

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

  useEffect(() => {
    if (!initialPin) {
      inputRefs.current[0]?.focus();
    }
  }, [initialPin]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pin = digits.join('');
    if (sessionId.trim() && pin.length === 4) {
      onVerify(sessionId.trim(), pin);
    }
  };

  return (
    <FrostedGlassCard
      radius={24}
      padding="p-6 md:p-8"
      className="max-w-md w-full mx-auto shadow-xl border border-emerald-100 bg-white/95"
    >
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 mb-3 border border-emerald-100 shadow-xs">
          <svg
            className="w-7 h-7"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
            />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-gray-900 tracking-tight">
          Doctor Handshake (Zero-Login)
        </h2>
        <p className="text-xs text-gray-500 mt-1 leading-relaxed">
          Masukkan 4-digit PIN dari layar ponsel pasien untuk membuka Lembar RME SOAP Permenkes No. 24/2022 secara langsung.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
            ID Sesi Periksa (Handshake ID)
          </label>
          <input
            type="text"
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            placeholder="Salin atau ketik UUID sesi..."
            className="w-full px-3.5 py-2.5 text-xs font-mono bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-800"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-2 text-center">
            4-Digit PIN Pasien
          </label>
          <div className="flex justify-center gap-3">
            {digits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleDigitChange(idx, e)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                className="w-13 h-14 text-center text-2xl font-bold font-mono bg-white border-2 border-gray-200 rounded-xl focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100 transition-all text-gray-900 shadow-xs"
              />
            ))}
          </div>
        </div>

        {errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
            <svg className="w-4 h-4 shrink-0 mt-0.5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <span>{errorMessage}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || !sessionId.trim() || digits.join('').length !== 4}
          className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <svg className="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span>Memverifikasi PIN...</span>
            </>
          ) : (
            <span>Buka Lembar SOAP Periksa</span>
          )}
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400">
        <span className="flex items-center gap-1">
          <svg className="w-3.5 h-3.5 text-emerald-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
          </svg>
          Kepatuhan UU PDP No. 27/2022
        </span>
        <span>Maks. 5x percobaan</span>
      </div>
    </FrostedGlassCard>
  );
}
