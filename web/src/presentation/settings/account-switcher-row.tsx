'use client';

import type { StoredAccountSession } from '@/domain/entities/multi-account';
import type { AccountSwitcher } from './use-account-switcher';

interface AccountSwitcherRowProps {
  acc: StoredAccountSession;
  isActive: boolean;
  isSwitching: boolean;
  isEditing: boolean;
  switcher: AccountSwitcher;
  onRemoveAccount?: (userId: string) => void;
}

export function AccountSwitcherRow({ acc, isActive, isSwitching, isEditing, switcher, onRemoveAccount }: AccountSwitcherRowProps) {
  const { nicknameDraft, setNicknameDraft, savingNickname, handleSwitch, handleSaveNickname, startEditingNickname, cancelEditingNickname } = switcher;
  return (
    <div
      key={acc.userId}
      className={`p-3 rounded-2xl border transition-all ${
        isActive
          ? 'bg-[#eaf6f7] border-[#b6dfe3]'
          : 'bg-white border-[#e1eaef] hover:border-[#b6dfe3] hover:bg-[#f5f9fa]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#d5f1ef] to-[#e9f5fb] text-[#0b4057] flex items-center justify-center font-extrabold text-xs shrink-0">
            {acc.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={acc.avatarUrl} alt="" className="w-full h-full rounded-xl object-cover" />
            ) : (
              acc.displayName.charAt(0).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#0b2d3d] truncate">
              {acc.nickname || acc.displayName}
            </p>
            <p className="text-[11px] text-[#526e7b] truncate">
              {acc.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isActive ? (
            <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200">
              Sedang Digunakan
            </span>
          ) : (
            <>
              <button
                type="button"
                disabled={isSwitching}
                onClick={() => handleSwitch(acc.userId)}
                className="text-xs font-bold text-white bg-[#0d6873] hover:bg-[#0b5360] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSwitching ? '...' : 'Beralih'}
              </button>
              {onRemoveAccount ? (
                <button
                  type="button"
                  onClick={() => onRemoveAccount(acc.userId)}
                  title="Hapus akun dari perangkat ini"
                  aria-label={`Hapus ${acc.nickname || acc.displayName}`}
                  className="text-[#71858e] hover:text-rose-600 p-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Inline Nickname Editor */}
      {isEditing ? (
        <div className="mt-2.5 pt-2.5 border-t border-[#d7ecee] flex items-center gap-1.5">
          <input
            type="text"
            value={nicknameDraft}
            onChange={(e) => setNicknameDraft(e.target.value)}
            placeholder="Misal: Ayah, Ibu..."
            maxLength={32}
            aria-label="Nama panggilan akun"
            className="flex-1 min-w-0 rounded-lg border border-[#b6dfe3] bg-white px-2.5 py-1 text-xs text-[#0b2d3d] focus:border-[#0d6873] focus:outline-none"
          />
          <button
            type="button"
            disabled={savingNickname}
            onClick={() => void handleSaveNickname(acc.userId)}
            className="rounded-lg bg-[#0d6873] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0b5360] disabled:opacity-50 cursor-pointer"
          >
            {savingNickname ? '...' : 'Simpan'}
          </button>
          <button
            type="button"
            disabled={savingNickname}
            onClick={() => cancelEditingNickname()}
            className="rounded-lg border border-[#d7ecee] bg-white px-2 py-1 text-[11px] font-semibold text-[#526e7b] hover:bg-[#f5f9fa] cursor-pointer"
          >
            Batal
          </button>
        </div>
      ) : (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={() => startEditingNickname(acc)}
            className="text-[11px] font-bold text-[#226b86] hover:text-[#0b4057] hover:underline cursor-pointer"
          >
            {acc.nickname ? 'Ubah nama panggilan' : 'Beri nama panggilan'}
          </button>
        </div>
      )}
    </div>
  );
}
