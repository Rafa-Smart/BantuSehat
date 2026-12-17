'use client';
import { BusySkeleton } from '@/presentation/components/loading-skeleton';

interface VideoCallControlsProps {
  joining: boolean;
  active: boolean;
  canJoinNow: boolean;
  canComplete: boolean;
  completing: boolean;
  onJoin: () => void | Promise<void>;
  onLeave: () => void | Promise<void>;
  onComplete: () => void | Promise<void>;
}

export function VideoCallControls({ joining, active, canJoinNow, canComplete, completing, onJoin, onLeave, onComplete }: VideoCallControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => void onJoin()}
        disabled={joining || active || !canJoinNow}
        className="rounded-full bg-navy-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
      >
        {joining ? 'Membuka ruang…' : active ? 'Sedang terhubung' : 'Masuk konsultasi'}
      </button>
      {(active || joining) && (
        <button
          type="button"
          onClick={() => void onLeave()}
          className="rounded-full border border-rose-200 bg-white px-6 py-3 text-sm font-bold text-rose-700"
        >
          {joining ? 'Batal masuk' : 'Akhiri panggilan'}
        </button>
      )}
      {canComplete && (
        <button
          type="button"
          disabled={completing}
          onClick={() => void onComplete()}
          className="rounded-full border border-teal-200 bg-teal-50 px-5 py-3 text-sm font-bold text-teal-900 disabled:opacity-50"
        >
          {completing ? <><BusySkeleton /> Menyimpan…</> : 'Tandai Konsultasi Selesai'}
        </button>
      )}
    </div>
  );
}
