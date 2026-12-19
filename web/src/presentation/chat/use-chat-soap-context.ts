'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { SoapGroupRepositoryImpl } from '@/composition/soap';
import type { SoapGroupList } from '@/domain/entities/soap-group';
import {
  EMPTY_SOAP_CHAT_SELECTION,
  coveredSoapRecordIds,
  toggleChatGroup,
  toggleChatRecord,
  type SoapChatSelection,
} from '@/domain/soap/soap-chat-selection';

const EMPTY_LIST: SoapGroupList = { groups: [], ungrouped: [] };

async function loadSoapList(): Promise<{ list: SoapGroupList } | null> {
  try {
    return { list: await new SoapGroupRepositoryImpl().listGroups() };
  } catch {
    return null;
  }
}

/** Konteks SOAP untuk AI chat: daftar grup/rekam, pilihan pasien, dan status popup. Pilihan berlaku selama sesi chat ini. */
export function useChatSoapContext() {
  const [list, setList] = useState<SoapGroupList>(EMPTY_LIST);
  const [selection, setSelection] = useState<SoapChatSelection>(EMPTY_SOAP_CHAT_SELECTION);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const applyResult = useCallback((result: { list: SoapGroupList } | null) => {
    if (result) {
      setList(result.list);
      setLoadFailed(false);
    } else {
      // Chat tetap berfungsi tanpa konteks SOAP; popup menampilkan pesan galat.
      setLoadFailed(true);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void loadSoapList().then((result) => {
      if (active) applyResult(result);
    });
    return () => {
      active = false;
    };
  }, [applyResult]);

  const openDialog = useCallback(() => {
    setIsDialogOpen(true);
    setIsLoading(true);
    void loadSoapList().then(applyResult);
  }, [applyResult]);

  const toggleGroup = useCallback((groupId: string) => {
    setSelection((current) => toggleChatGroup(current, groupId));
  }, []);

  const toggleRecord = useCallback((recordId: string) => {
    setSelection((current) => toggleChatRecord(current, recordId));
  }, []);

  const clearSelection = useCallback(() => setSelection(EMPTY_SOAP_CHAT_SELECTION), []);

  const coveredCount = useMemo(() => coveredSoapRecordIds(selection, list).size, [selection, list]);

  return {
    list,
    selection,
    coveredCount,
    isLoading,
    loadFailed,
    isDialogOpen,
    openDialog,
    closeDialog: () => setIsDialogOpen(false),
    toggleGroup,
    toggleRecord,
    clearSelection,
  };
}
