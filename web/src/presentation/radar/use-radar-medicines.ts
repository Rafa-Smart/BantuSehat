'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { BpomMedicine } from '@/domain/entities/radar';
import type { SearchBpomMedicinesUseCase } from '@/domain/usecases/search-bpom-medicines';
import { scheduleLocalReminder } from '@/composition/reminders';
import { type DrugClassFilter } from './medicine-search-bar';
import type { ReminderData } from '@/presentation/chat/reminder-suggestion-dialog';

interface UseRadarMedicinesOptions {
  searchMedicinesUseCase: SearchBpomMedicinesUseCase;
  activeTab: number;
  onScheduleReminder?: (data: ReminderData) => void;
}

/** State tab Obat BPOM: pencarian, filter golongan, pengingat obat, dan toast. */
export function useRadarMedicines({ searchMedicinesUseCase, activeTab, onScheduleReminder }: UseRadarMedicinesOptions) {
  const [reminderToast, setReminderToast] = useState<string | null>(null);
  const [medicineQuery, setMedicineQuery] = useState('');
  const [selectedDrugClass, setSelectedDrugClass] = useState<DrugClassFilter>(null);
  const [isSearchingMedicines, setIsSearchingMedicines] = useState(false);
  const [medicinesResult, setMedicinesResult] = useState<{
    query: string;
    totalFound: number;
    items: BpomMedicine[];
  } | null>(null);
  const [medicinesError, setMedicinesError] = useState<string | null>(null);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const medicineTabInitialized = useRef(false);

  const showReminderToast = (msg: string) => {
    setReminderToast(msg);
    setTimeout(() => {
      setReminderToast(null);
    }, 3500);
  };

  // Fetch medicines (empty query loads full verified catalog)
  const searchMedicines = useCallback(
    async (q: string, drugClassFilter: DrugClassFilter) => {
      const trimmed = q.trim();
      setIsSearchingMedicines(true);
      setMedicinesError(null);
      try {
        const res = await searchMedicinesUseCase.execute({
          query: trimmed,
          limit: 50,
          drugClass: drugClassFilter,
        });
        setMedicinesResult(res);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal mencari obat pada katalog BPOM.';
        setMedicinesError(msg);
      } finally {
        setIsSearchingMedicines(false);
      }
    },
    [searchMedicinesUseCase],
  );

  // Load full verified medicine catalog immediately when user opens the Obat tab.
  useEffect(() => {
    if (activeTab !== 1 || medicineTabInitialized.current) return;
    medicineTabInitialized.current = true;
    void searchMedicines('', selectedDrugClass);
  }, [activeTab, searchMedicines, selectedDrugClass]);

  // Handle medicine query changes with debounce
  const handleMedicineQueryChange = (q: string) => {
    setMedicineQuery(q);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      searchMedicines(q, selectedDrugClass);
    }, q.trim().length === 0 ? 150 : 350);
  };

  // Handle drug class filter changes
  const handleDrugClassChange = (cls: DrugClassFilter) => {
    setSelectedDrugClass(cls);
    searchMedicines(medicineQuery, cls);
  };

  // Handle medicine reminder scheduling
  const handleScheduleMedicineReminder = (med: BpomMedicine) => {
    const today = new Date().toISOString().split('T')[0] ?? '';
    const reminderData: ReminderData = {
      title: `Minum ${med.genericName}`,
      type: 'medication',
      times: ['08:00', '13:00', '19:00'],
      startDate: today,
      instructions: med.standardDosage || 'Sesuai anjuran resep/label kemasan',
    };

    if (onScheduleReminder) {
      onScheduleReminder(reminderData);
    } else {
      try {
        scheduleLocalReminder(reminderData);
      } catch {
        // Storage unavailable
      }
    }
    showReminderToast(`Pengingat "${reminderData.title}" berhasil ditambahkan ke jadwal.`);
  };

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  return {
    reminderToast,
    medicineQuery,
    selectedDrugClass,
    isSearchingMedicines,
    medicinesResult,
    medicinesError,
    handleMedicineQueryChange,
    handleDrugClassChange,
    handleScheduleMedicineReminder,
  };
}
