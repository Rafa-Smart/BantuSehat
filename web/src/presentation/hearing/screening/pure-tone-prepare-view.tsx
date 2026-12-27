'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';

interface Props {
  headphoneConfirmed: boolean;
  setHeadphoneConfirmed: (value: boolean) => void;
  quietRoomConfirmed: boolean;
  setQuietRoomConfirmed: (value: boolean) => void;
  startHwTest: () => void;
}

export function PureTonePrepareView({
  headphoneConfirmed,
  setHeadphoneConfirmed,
  quietRoomConfirmed,
  setQuietRoomConfirmed,
  startHwTest,
}: Props) {
  return (
    <div className="space-y-4">
      <FrostedGlassCard padding="p-6" className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-navy-800">Siapkan Dulu Sebelum Mulai</h2>
          <p className="mt-1 text-sm leading-relaxed text-text-muted">
            Anda akan mendengar bunyi dari nada rendah sampai tinggi, di telinga kanan lalu kiri. Sebagian percobaan sengaja hening.
            Ini perkiraan awal, bukan tes pendengaran resmi dan bukan diagnosis.
          </p>
        </div>
        <LockedFeatureTrigger
          compact
          title="Mode Suara Akurat (Hanya di Aplikasi Android)"
          buttonLabel="Mode Suara Akurat"
          description="Nada dan suara bising yang lebih akurat (lewat sistem suara Android) hanya tersedia di aplikasi Android BantuSehat."
          highlights={[
            'Suara kiri/kanan diatur langsung oleh Android',
            'Di web, tes perkiraan awal tetap bisa dipakai di bawah',
          ]}
        />
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs font-medium text-amber-900">
          Atur volume ponsel ke sekitar 50–60% lalu jangan diubah sampai tes selesai. Lepas earphone bila tidak nyaman.
        </div>
        <div className="space-y-2 pt-1">
          <p className="text-xs font-bold text-navy-800">Pastikan dua hal ini</p>
          <label className="flex items-center gap-2.5 text-sm text-navy-800">
            <input
              type="checkbox"
              checked={headphoneConfirmed}
              onChange={(e) => setHeadphoneConfirmed(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Saya memakai earphone/headphone kiri &amp; kanan dengan benar</span>
          </label>
          <label className="flex items-center gap-2.5 text-sm text-navy-800">
            <input
              type="checkbox"
              checked={quietRoomConfirmed}
              onChange={(e) => setQuietRoomConfirmed(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Saya berada di ruangan yang cukup tenang</span>
          </label>
        </div>
      </FrostedGlassCard>

      <button
        type="button"
        disabled={!headphoneConfirmed || !quietRoomConfirmed}
        onClick={startHwTest}
        className="w-full rounded-2xl bg-sky-600 px-5 py-3.5 text-sm font-bold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-50"
      >
        Mulai Tes Telinga Kanan
      </button>
    </div>
  );
}
