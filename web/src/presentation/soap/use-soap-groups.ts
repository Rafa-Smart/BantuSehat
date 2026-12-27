'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { SoapGroupRepositoryImpl } from '@/composition/soap';
import type { SoapGroupList, SoapGroupTarget } from '@/domain/entities/soap-group';
import type { ISoapGroupRepository } from '@/domain/repositories/soap-group-repository';
import { DeleteSoapNotesUseCase } from '@/domain/usecases/delete-soap-notes';
import { ManageSoapGroupsUseCase } from '@/domain/usecases/manage-soap-groups';

const EMPTY_LIST: SoapGroupList = { groups: [], ungrouped: [] };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.';
}

/** State dan aksi grup SOAP. Setiap perubahan memuat ulang daftar dari server. */
export function useSoapGroups(repository?: ISoapGroupRepository) {
  const useCase = useMemo(
    () => new ManageSoapGroupsUseCase(repository ?? new SoapGroupRepositoryImpl()),
    [repository],
  );
  const deleter = useMemo(() => new DeleteSoapNotesUseCase(new SoapGroupRepositoryImpl()), []);
  const [data, setData] = useState<SoapGroupList>(EMPTY_LIST);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Muat ulang dari server setelah setiap aksi.
  const refresh = useCallback(async () => {
    try {
      setData(await useCase.listGroups());
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(messageOf(error));
    }
  }, [useCase]);

  // Pemuatan awal; hasil yang sudah tidak relevan (unmount) diabaikan.
  useEffect(() => {
    let active = true;
    useCase.listGroups()
      .then((list) => {
        if (!active) return;
        setData(list);
        setErrorMessage(null);
      })
      .catch((error: unknown) => {
        if (active) setErrorMessage(messageOf(error));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [useCase]);

  /** Menjalankan aksi lalu memuat ulang. Mengembalikan false bila gagal. */
  const runAction = useCallback(async (action: () => Promise<unknown>): Promise<boolean> => {
    setErrorMessage(null);
    try {
      await action();
      await refresh();
      return true;
    } catch (error) {
      setErrorMessage(messageOf(error));
      return false;
    }
  }, [refresh]);

  return {
    groups: data.groups,
    ungrouped: data.ungrouped,
    isLoading,
    errorMessage,
    dismissError: () => setErrorMessage(null),
    reload: refresh,
    createGroup: (name: string) => runAction(() => useCase.createGroup(name)),
    renameGroup: (groupId: string, name: string) => runAction(() => useCase.renameGroup(groupId, name)),
    renameRecord: (recordId: string, title: string) => runAction(() => useCase.renameRecord(recordId, title)),
    deleteGroup: (groupId: string) => runAction(() => deleter.deleteGroup(groupId)),
    deleteRecord: (recordId: string) => runAction(() => deleter.deleteRecord(recordId)),
    moveRecord: (recordId: string, target: SoapGroupTarget) => runAction(() => useCase.moveRecord(recordId, target)),
  };
}
