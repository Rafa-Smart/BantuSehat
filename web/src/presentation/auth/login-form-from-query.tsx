'use client';

import { useSearchParams } from 'next/navigation';
import { LoginForm } from './login-form';

/** Pesan dari Supabase Auth Hook (mis. penolakan akun di luar daftar izin mode lomba) sampai ke #masuk?error=... lewat redirect OAuth callback. */
function resolveQueryError(params: URLSearchParams): string | undefined {
  const description = params.get('error_description');
  if (description) return description;
  return params.get('error') ? 'Proses masuk tidak berhasil. Silakan coba lagi.' : undefined;
}

export function LoginFormFromQuery() {
  const params = useSearchParams();
  const requested = params.get('redirect') || '/app';
  const redirectTo = requested.startsWith('/') && !requested.startsWith('//') ? requested : '/app';
  return (
    <LoginForm
      initialMode={params.get('mode') === 'register' ? 'register' : 'login'}
      initialRole={params.get('peran') === 'dokter' ? 'doctor' : 'patient'}
      initialError={resolveQueryError(params)}
      redirectTo={redirectTo}
    />
  );
}
