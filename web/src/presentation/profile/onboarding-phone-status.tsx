'use client';

import { useEffect, useState } from 'react';
import { validateSosPhone } from '@/composition/sos';
import {
  isPhoneCandidate, phoneVerificationCopy, type PhoneVerificationState,
} from '@/domain/profile/phone-verification-status';

const DEBOUNCE_MS = 600;

interface PhoneResult {
  phone: string;
  state: Exclude<PhoneVerificationState, 'idle'>;
}

/** Memeriksa nomor yang diketik ke database; tidak menyimpan apa pun. */
export function OnboardingPhoneStatus({ phone }: { phone: string }) {
  const [result, setResult] = useState<PhoneResult | null>(null);

  useEffect(() => {
    if (!isPhoneCandidate(phone)) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      validateSosPhone(phone)
        .then((res) => { if (active) setResult({ phone, state: res.found ? 'verified' : 'unverified' }); })
        .catch(() => { if (active) setResult({ phone, state: 'error' }); });
    }, DEBOUNCE_MS);
    return () => { active = false; clearTimeout(timer); };
  }, [phone]);

  // Hasil hanya ditampilkan untuk nomor yang sedang diketik; nomor berubah = hasil lama tidak berlaku.
  const current = result && result.phone === phone && isPhoneCandidate(phone) ? result.state : null;
  if (!current) return null;
  return (
    <p role="status" className={`text-xs ${current === 'verified' ? 'text-emerald-700' : 'text-amber-800'}`}>
      {phoneVerificationCopy(current)}
    </p>
  );
}
