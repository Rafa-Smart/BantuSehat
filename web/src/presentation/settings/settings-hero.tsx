'use client';

import { GOOGLE_SIGNIN_ENABLED } from '@/core/config/google-signin';
import { WorkspacePageHeader, workspacePrimaryAction } from '../workspace/workspace-page-header';

interface SettingsHeroProps {
  onAddGoogleAccount?: () => void;
  showAddGoogleAccount?: boolean;
}

export function SettingsHero({ onAddGoogleAccount, showAddGoogleAccount = true }: SettingsHeroProps) {
  return (
    <WorkspacePageHeader
      title="Profil &amp; Multi-Akun Keluarga"
      description="Kelola akun keluarga, profil medis, notifikasi, aksesibilitas, dan privasi data."
      actions={
        showAddGoogleAccount ? (
          <button
            type="button"
            onClick={onAddGoogleAccount}
            disabled={!GOOGLE_SIGNIN_ENABLED}
            title={GOOGLE_SIGNIN_ENABLED ? undefined : 'Masuk dengan Google sedang dalam masa demo'}
            className={`${workspacePrimaryAction} disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12.545,10.239v3.821h5.445c-0.712,2.315-2.647,3.972-5.445,3.972c-3.332,0-6.033-2.701-6.033-6.032s2.701-6.032,6.033-6.032c1.498,0,2.866,0.549,3.921,1.453l2.814-2.814C17.503,2.988,15.139,2,12.545,2C7.021,2,2.543,6.477,2.543,12s4.478,10,10.002,10c8.396,0,10.249-7.85,9.426-11.761H12.545z" />
            </svg>
            <span>+ Tambahkan Akun Google</span>
          </button>
        ) : null
      }
    />
  );
}
