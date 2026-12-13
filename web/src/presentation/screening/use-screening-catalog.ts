'use client';

import { useMemo, useState } from 'react';
import type { ScreeningModule } from '@/domain/entities/screening';
import { MILD_SCREENING_MODULE_IDS } from '@/domain/services/screening-flow';

export function useScreeningCatalog(modules: ScreeningModule[]) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'mild' | 'chronic'>('all');
  const [activeTab, setActiveTab] = useState<'catalog' | 'history'>('catalog');

  const filteredModules = useMemo(() => {
    if (categoryFilter === 'mild') {
      return modules.filter((m) => MILD_SCREENING_MODULE_IDS.has(m.id));
    }
    if (categoryFilter === 'chronic') {
      return modules.filter((m) => !MILD_SCREENING_MODULE_IDS.has(m.id));
    }
    return modules;
  }, [modules, categoryFilter]);

  const mildCount = useMemo(
    () => modules.filter((m) => MILD_SCREENING_MODULE_IDS.has(m.id)).length,
    [modules],
  );

  const chronicCount = useMemo(
    () => modules.filter((m) => !MILD_SCREENING_MODULE_IDS.has(m.id)).length,
    [modules],
  );

  return {
    categoryFilter,
    setCategoryFilter,
    activeTab,
    setActiveTab,
    filteredModules,
    mildCount,
    chronicCount,
  };
}
