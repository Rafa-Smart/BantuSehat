'use client';

import { SETTINGS_TABS, type SettingsTabId } from './settings-tabs';

interface SettingsTabBarProps {
  activeTab: SettingsTabId;
  onSelect: (tab: SettingsTabId) => void;
}

export function SettingsTabBar({ activeTab, onSelect }: SettingsTabBarProps) {
  return (
    <div
      role="tablist"
      aria-label="Navigasi bagian pengaturan"
      className="settings-tabs"
    >
      {SETTINGS_TABS.map((tab) => {
        const selected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`panel-${tab.id}`}
            onClick={() => onSelect(tab.id)}
            className="settings-tab"
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
