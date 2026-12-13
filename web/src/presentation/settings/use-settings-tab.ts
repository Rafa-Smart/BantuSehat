'use client';

import { useEffect, useState } from 'react';
import type { SettingsTabId } from './settings-tabs';

export function useSettingsTab(initialTab: SettingsTabId) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (hash === '#telegram' || hash === '#notifikasi') {
      queueMicrotask(() => setActiveTab('notifikasi'));
    } else if (hash === '#profil-medis') {
      queueMicrotask(() => setActiveTab('profil'));
    } else if (hash === '#aksesibilitas-privasi') {
      queueMicrotask(() => setActiveTab('privasi'));
    }
  }, []);

  return { activeTab, setActiveTab };
}
