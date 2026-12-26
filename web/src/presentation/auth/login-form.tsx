'use client';

import { CooldownDialog } from '@/presentation/security/cooldown-dialog';

import { useLoginForm } from './use-login-form';
import {
  LoginBrandHeader,
  LoginRolePicker,
  LoginGoogleButton,
  LoginAlertsArea,
  LoginEmailForm,
  LoginFooter,
} from './login-form-sections';

export interface LoginFormProps {
  initialMode?: 'login' | 'register';
  initialRole?: 'patient' | 'doctor';
  initialNotice?: string;
  initialError?: string;
  redirectTo?: string;
  onSuccess?: () => void;
  className?: string;
}

export function LoginForm({
  initialMode = 'login',
  initialRole = 'patient',
  initialNotice,
  initialError,
  redirectTo = '/app',
  onSuccess,
  className = '',
}: LoginFormProps) {
  const {
    mode, setMode, registerRole, setRegisterRole,
    email, setEmail, password, setPassword,
    showPassword, setShowPassword,
    isLoading, error, setError, notice,
    handleSubmit, handleGoogleLogin, cooldown,
  } = useLoginForm({ initialMode, initialRole, initialNotice, initialError, redirectTo, onSuccess });

  return (
    <div className={`w-full max-w-md mx-auto space-y-6 ${className}`}>
      <LoginBrandHeader mode={mode} registerRole={registerRole} />

      <LoginRolePicker mode={mode} registerRole={registerRole} onSelect={setRegisterRole} />

      <LoginGoogleButton isLoading={isLoading} onClick={handleGoogleLogin} />

      <div className="flex items-center my-3">
        <div className="flex-1 border-t border-slate-200" />
        <span className="px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">atau dengan email</span>
        <div className="flex-1 border-t border-slate-200" />
      </div>

      <LoginAlertsArea notice={notice} error={error} />

      <LoginEmailForm
        mode={mode} email={email}
        onEmailChange={(v) => { setEmail(v); if (error) setError(null); }}
        password={password}
        onPasswordChange={(v) => { setPassword(v); if (error) setError(null); }}
        showPassword={showPassword}
        onTogglePassword={() => setShowPassword((p) => !p)}
        isLoading={isLoading}
        onSubmit={handleSubmit}
      />

      <CooldownDialog waitMs={cooldown.waitMs} onClose={cooldown.dismiss} />

      <LoginFooter mode={mode} initialMode={initialMode} onSwitchMode={(m) => { setMode(m); setError(null); }} />
    </div>
  );
}
