'use client';

import { useState } from 'react';
import type { StoredAccountSession } from '@/domain/entities/multi-account';

interface AccountSwitcherInput {
  activeAccount: StoredAccountSession | null | undefined;
  onSwitchAccount?: (userId: string) => Promise<void> | void;
  onSetAccountNickname?: (userId: string, nickname: string) => void | Promise<void>;
}

export function useAccountSwitcher({ activeAccount, onSwitchAccount, onSetAccountNickname }: AccountSwitcherInput) {
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [editingNicknameId, setEditingNicknameId] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [savingNickname, setSavingNickname] = useState(false);

  const handleSwitch = async (userId: string) => {
    if (userId === activeAccount?.userId) return;
    setSwitchingId(userId);
    try {
      await onSwitchAccount?.(userId);
    } finally {
      setSwitchingId(null);
    }
  };

  const handleSaveNickname = async (userId: string) => {
    setSavingNickname(true);
    try {
      await onSetAccountNickname?.(userId, nicknameDraft.trim().slice(0, 32));
      setEditingNicknameId(null);
    } finally {
      setSavingNickname(false);
    }
  };

  const startEditingNickname = (account: StoredAccountSession) => {
    setEditingNicknameId(account.userId);
    setNicknameDraft(account.nickname ?? '');
  };

  const cancelEditingNickname = () => setEditingNicknameId(null);

  return {
    switchingId,
    editingNicknameId,
    nicknameDraft,
    setNicknameDraft,
    savingNickname,
    handleSwitch,
    handleSaveNickname,
    startEditingNickname,
    cancelEditingNickname,
  };
}

export type AccountSwitcher = ReturnType<typeof useAccountSwitcher>;
