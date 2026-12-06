'use client';

import { useSearchParams } from 'next/navigation';
import { LoginForm } from './login-form';

export function LoginFormFromQuery() {
  const params = useSearchParams();
  const requested = params.get('redirect') || '/app';
  const redirectTo = requested.startsWith('/') && !requested.startsWith('//') ? requested : '/app';
  return <LoginForm initialMode={params.get('mode') === 'register' ? 'register' : 'login'} initialRole={params.get('peran') === 'dokter' ? 'doctor' : 'patient'} redirectTo={redirectTo} />;
}
