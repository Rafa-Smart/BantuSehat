import type { SpatialTrailNode } from '@/domain/services/cognitive-screening';

interface TrailStageProps {
  nodes: readonly SpatialTrailNode[];
  /** Lingkaran ke-0..doneCount-1 sudah tersambung. */
  doneCount: number;
  /** Lingkaran yang salah ketuk (putar ulang) ditandai merah. */
  wrongLabel?: string;
  onTap?: (label: string) => void;
}

function nodeClass(done: boolean, wrong: boolean): string {
  if (wrong) return 'border-rose-600 bg-rose-50 text-rose-700 ring-4 ring-rose-300';
  if (done) return 'border-emerald-600 bg-emerald-600 text-white';
  return 'border-navy-800 bg-white text-navy-800';
}

/** Bidang titik tes sambung titik; garis menghubungkan titik yang sudah benar. */
export function TrailStage({ nodes, doneCount, wrongLabel, onTap }: TrailStageProps) {
  return (
    <div className="relative h-[26rem] w-full overflow-hidden rounded-3xl border border-sky-200 bg-slate-50/90 sm:h-[34rem]">
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {nodes.slice(0, doneCount).map((node, i) => {
          const prev = nodes[i - 1];
          if (!prev) return null;
          return <line key={`${prev.label}-${node.label}`} x1={prev.nx * 100} y1={prev.ny * 100} x2={node.nx * 100} y2={node.ny * 100} stroke="#0284c7" strokeWidth={0.8} />;
        })}
      </svg>
      {nodes.map((node, i) => (
        <button
          key={node.label}
          type="button"
          disabled={!onTap}
          onClick={() => onTap?.(node.label)}
          style={{ left: `${node.nx * 100}%`, top: `${node.ny * 100}%`, transform: 'translate(-50%, -50%)' }}
          className={`absolute flex h-14 w-14 items-center justify-center rounded-full border-2 text-base font-extrabold shadow-xs transition disabled:cursor-default ${nodeClass(i < doneCount, node.label === wrongLabel)}`}
        >
          {node.label}
        </button>
      ))}
    </div>
  );
}
