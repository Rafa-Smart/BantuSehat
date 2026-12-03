'use client';

/** Minimal SVG trend chart with zero external chart dependencies. */
export function SimpleTrendChart({
  values,
  unit,
  label,
}: {
  values: readonly number[];
  unit: string;
  label: string;
}) {
  if (values.length < 2) {
    return (
      <p className="text-xs text-text-muted">
        Catat minimal 2 pengukuran untuk melihat grafik tren {label}.
      </p>
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const w = 280;
  const h = 72;
  const pts = values
    .map((v, i) => {
      const x = 8 + (i / (values.length - 1)) * (w - 16);
      const y = h - 8 - ((v - min) / span) * (h - 16);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs text-text-muted">
        <span>Tren {label} ({values.length} catatan)</span>
        <span>
          Rentang: {min}–{max} {unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-20 w-full rounded-lg bg-slate-50">
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          className="text-sky-600"
          points={pts}
        />
      </svg>
    </div>
  );
}
