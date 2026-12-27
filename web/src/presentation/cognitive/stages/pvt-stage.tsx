export type PvtState = 'wait' | 'go' | 'early';

/** Kotak tes reaksi: biru tua saat menunggu, hijau saat harus ditekan. Dipakai tes langsung dan putar ulang. */
export function PvtStage({ state, label, onTap }: { state: PvtState; label: string; onTap?: () => void }) {
  const tone = state === 'go' ? 'bg-emerald-600' : state === 'early' ? 'bg-rose-600' : 'bg-navy-800';
  return (
    <button
      type="button"
      disabled={!onTap}
      onClick={onTap}
      className={`flex h-64 w-full items-center justify-center rounded-3xl px-6 text-center text-2xl font-extrabold text-white shadow-inner transition-colors duration-150 disabled:cursor-default sm:h-80 ${tone}`}
    >
      {label}
    </button>
  );
}
