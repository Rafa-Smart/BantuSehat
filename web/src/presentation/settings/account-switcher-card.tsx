'use client';

import type { StoredAccountSession } from '@/domain/entities/multi-account';
import { GOOGLE_SIGNIN_ENABLED } from '@/core/config/google-signin';
import { GoogleDemoNotice } from '../auth/google-demo-notice';
import { AccountSwitcherRow } from './account-switcher-row';
import type { AccountSwitcher } from './use-account-switcher';

interface AccountSwitcherCardProps {
  accounts: StoredAccountSession[];
  activeAccount: StoredAccountSession | null | undefined;
  switchError?: string | null;
  switcher: AccountSwitcher;
  onRemoveAccount?: (userId: string) => void;
  onAddGoogleAccount?: () => void;
}

export function AccountSwitcherCard({
  accounts,
  activeAccount,
  switchError,
  switcher,
  onRemoveAccount,
  onAddGoogleAccount,
}: AccountSwitcherCardProps) {
  const { switchingId, editingNicknameId } = switcher;
  return (
    <section
      aria-labelledby="vault-heading"
      className="settings-card lg:col-span-4 p-6 flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 id="vault-heading" className="text-base font-extrabold text-[#0b2d3d] tracking-tight">
            Beralih Akun Cepat
          </h3>
          <span className="text-[11px] font-extrabold text-[#0c5260] bg-[#eaf6f7] border border-[#d7ecee] px-2.5 py-0.5 rounded-full">
            {accounts.length} / 5 Akun
          </span>
        </div>
        <p className="text-xs text-[#526e7b] leading-relaxed mb-4">
          Beralih antar akun yang tersimpan di perangkat ini. Riwayat medis pada server diakses sesuai sesi aktif.
        </p>

        {switchError && (
          <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {switchError}
          </p>
        )}

        {/* List Akun */}
        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
          {accounts.map((acc) => {
            const isActive = acc.userId === activeAccount?.userId;
            const isSwitching = switchingId === acc.userId;
            const isEditing = editingNicknameId === acc.userId;

            return (
              <AccountSwitcherRow
                key={acc.userId}
                acc={acc}
                isActive={isActive}
                isSwitching={isSwitching}
                isEditing={isEditing}
                switcher={switcher}
                onRemoveAccount={onRemoveAccount}
              />
            );
          })}
        </div>
      </div>

      <div className="pt-4 border-t border-[#edf3f5] mt-4">
        <button
          type="button"
          onClick={onAddGoogleAccount}
          disabled={!GOOGLE_SIGNIN_ENABLED}
          className="w-full py-2.5 px-4 rounded-xl border border-dashed border-[#8cc5cc] text-[#0c5260] hover:bg-[#eaf6f7] font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span>+ Tambahkan Akun Google</span>
        </button>
        {GOOGLE_SIGNIN_ENABLED ? null : <GoogleDemoNotice className="mt-3" />}
      </div>
    </section>
  );
}
