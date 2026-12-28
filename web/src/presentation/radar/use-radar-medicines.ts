'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { BpomMedicine } from '@/domain/entities/radar';
import type { SearchBpomMedicinesUseCase } from '@/domain/usecases/search-bpom-medicines';
import { type DrugClassFilter } from './medicine-search-bar';

interface UseRadarMedicinesOptions {
  searchMedicinesUseCase: SearchBpomMedicinesUseCase;
  activeTab: number;
}

/** State tab Obat BPOM: pencarian dan filter golongan. Pengingat dibuat lewat formulir pengingat. */
export function useRadarMedicines({ searchMedicinesUseCase, activeTab }: UseRadarMedicinesOptions) {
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

  // Fetch medicines (empty query loads full verified catalog)
  const searchMedicines = useCallback(
    async (q: string, drugClassFilter: DrugClassFilter) => {
      const trimmed = q.trim();
      setIsSearchingMedicines(true);
      setMedicinesError(null);
      try {
        const res = trimmed
          ? await searchMedicinesUseCase.execute({ query: trimmed, limit: 50, drugClass: drugClassFilter })
          : await searchMedicinesUseCase.loadCatalog(drugClassFilter);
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

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  return {
    medicineQuery,
    selectedDrugClass,
    isSearchingMedicines,
    medicinesResult,
    medicinesError,
    handleMedicineQueryChange,
    handleDrugClassChange,
  };
}
