'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import type { Dispatch, SetStateAction } from 'react';
import type { EmergencySosSettings } from '@/domain/entities/emergency-ice';

interface SosTemplateSettingsCardProps {
  settings: EmergencySosSettings;
  setSettings: Dispatch<SetStateAction<EmergencySosSettings>>;
  saving: boolean;
  onSave: () => void;
}

export function SosTemplateSettingsCard({
  settings,
  setSettings,
  saving,
  onSave,
}: SosTemplateSettingsCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
      <h4 className="text-xs font-bold text-slate-900">
        Template Pesan & Pengaturan Pengiriman
      </h4>
      <textarea
        rows={3}
        value={settings.message_template}
        onChange={(e) =>
          setSettings((prev) => ({ ...prev, message_template: e.target.value }))
        }
        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-teal-500"
        placeholder="Tulis template pesan darurat Anda..."
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={settings.include_location}
            onChange={(e) =>
              setSettings((prev) => ({ ...prev, include_location: e.target.checked }))
            }
            className="rounded border-slate-300 text-teal-600"
          />
          Sertakan Pin Lokasi GPS & Google Maps otomatis
        </label>

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <span>Countdown:</span>
          <select
            value={settings.countdown_seconds}
            onChange={(e) =>
              setSettings((prev) => ({
                ...prev,
                countdown_seconds: Number(e.target.value),
              }))
            }
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
          >
            {[5, 6, 7, 8, 9, 10].map((sec) => (
              <option key={sec} value={sec}>
                {sec} detik
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        type="button"
        disabled={saving}
        onClick={() => onSave()}
        className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {saving ? <><BusySkeleton /> Menyimpan...</> : 'Simpan Template & Pengaturan SOS'}
      </button>
    </div>
  );
}
