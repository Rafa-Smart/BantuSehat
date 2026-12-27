import { progressIndex, progressLabels, type GuidedKind, type GuidedPhase } from '@/domain/early-detection/guided-steps';

/** Penanda langkah: panduan, sisi kanan, sisi kiri, hasil. Langkah yang sudah selesai bercentang. */
export function GuidedProgress({ kind, phase }: { kind: GuidedKind; phase: GuidedPhase }) {
  const at = progressIndex(phase);
  return (
    <ol className="flex items-center gap-1.5 text-xs font-bold" aria-label="Langkah tes">
      {progressLabels(kind).map((label, i) => {
        const tone = i < at ? 'bg-emerald-600 text-white' : i === at ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-500';
        return (
          <li key={label} aria-current={i === at ? 'step' : undefined} className={`flex-1 rounded-full px-2 py-1.5 text-center ${tone}`}>
            {i < at ? '✓ ' : ''}{label}
          </li>
        );
      })}
    </ol>
  );
}
