'use client';

export interface BarChartItem {
  label: string;
  value: number;
  maxValue: number;
  valueText: string;
  colorClass?: string;
}

export function BarComparisonChart({
  title,
  items,
}: {
  title: string;
  items: readonly BarChartItem[];
}) {
  return (
    <div className="space-y-3 rounded-2xl border border-sky-200/80 bg-slate-50/70 p-4">
      <h4 className="text-sm font-bold text-navy-800">{title}</h4>
      <div className="space-y-2.5">
        {items.map((item) => {
          const pct =
            item.maxValue > 0
              ? Math.min(100, Math.max(0, (item.value / item.maxValue) * 100))
              : 0;
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-text-main">{item.label}</span>
                <span className="font-bold text-navy-800">{item.valueText}</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-sky-100">
                <div
                  className={`h-full rounded-full transition-all ${item.colorClass ?? 'bg-sky-600'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AudiogramCurveChart({
  frequenciesHz,
  rightRelDb,
  leftRelDb,
}: {
  frequenciesHz: readonly number[];
  rightRelDb: Record<number, number | null>;
  leftRelDb: Record<number, number | null>;
}) {
  const width = 460;
  const height = 190;
  const padL = 42;
  const padR = 16;
  const padT = 14;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xFor = (i: number) =>
    frequenciesHz.length <= 1
      ? padL + plotW / 2
      : padL + (i / (frequenciesHz.length - 1)) * plotW;
  const yFor = (db: number) =>
    padT + ((Math.min(0, Math.max(-36, db)) + 36) / 36) * plotH;

  const buildPolyline = (map: Record<number, number | null>) => {
    const segs: string[] = [];
    frequenciesHz.forEach((hz, idx) => {
      const val = map[hz];
      if (typeof val === 'number') {
        segs.push(`${xFor(idx).toFixed(1)},${yFor(val).toFixed(1)}`);
      }
    });
    return segs.join(' ');
  };

  return (
    <div className="space-y-2 rounded-2xl border border-sky-200/80 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-navy-800">Batas Dengar per Nada (Perkiraan)</h4>
        <span className="text-xs font-semibold text-text-muted">
          <span className="text-rose-600">O Kanan</span> ·{' '}
          <span className="text-sky-700">X Kiri</span>
        </span>
      </div>
      <p className="text-[11px] text-text-muted">
        Skala relatif (-36 dB pelan s.d. 0 dB jelas) · Tidak terkalibrasi dB HL
      </p>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label="Kurva ambang pendengaran relatif"
      >
        {[-36, -24, -12, 0].map((db) => {
          const y = yFor(db);
          return (
            <g key={db}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#dbeafe" strokeWidth={1} />
              <text x={4} y={y + 3} fontSize={10} fill="#4d6977">
                {db}dB
              </text>
            </g>
          );
        })}
        {frequenciesHz.map((hz, i) => {
          const x = xFor(i);
          return (
            <g key={hz}>
              <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#e2e8f0" strokeWidth={1} />
              <text x={x} y={padT + plotH + 16} textAnchor="middle" fontSize={10} fill="#4d6977">
                {hz >= 1000 ? `${hz / 1000}k` : hz}
              </text>
            </g>
          );
        })}
        <polyline
          fill="none"
          stroke="#e11d48"
          strokeWidth={2.2}
          points={buildPolyline(rightRelDb)}
        />
        <polyline
          fill="none"
          stroke="#0369a1"
          strokeWidth={2.2}
          points={buildPolyline(leftRelDb)}
        />
        {frequenciesHz.map((hz, i) => {
          const x = xFor(i);
          const r = rightRelDb[hz];
          const l = leftRelDb[hz];
          return (
            <g key={`pts-${hz}`}>
              {typeof r === 'number' ? (
                <circle
                  cx={x}
                  cy={yFor(r)}
                  r={5}
                  fill="#ffffff"
                  stroke="#e11d48"
                  strokeWidth={2.2}
                />
              ) : null}
              {typeof l === 'number' ? (
                <g stroke="#0369a1" strokeWidth={2.2}>
                  <line x1={x - 4.5} y1={yFor(l) - 4.5} x2={x + 4.5} y2={yFor(l) + 4.5} />
                  <line x1={x + 4.5} y1={yFor(l) - 4.5} x2={x - 4.5} y2={yFor(l) + 4.5} />
                </g>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function QuadrantHeatmapChart({
  title,
  rightSeenRatio,
  leftSeenRatio,
}: {
  title: string;
  rightSeenRatio: Record<string, number>;
  leftSeenRatio: Record<string, number>;
}) {
  const renderEye = (label: string, map: Record<string, number>) => {
    const cells = [
      ['upper_left', 'Kiri Atas'],
      ['upper_right', 'Kanan Atas'],
      ['lower_left', 'Kiri Bawah'],
      ['lower_right', 'Kanan Bawah'],
    ] as const;
    return (
      <div className="space-y-1.5">
        <p className="text-center text-xs font-bold text-navy-800">{label}</p>
        <div className="grid grid-cols-2 gap-1.5">
          {cells.map(([key, name]) => {
            const ratio = Math.min(1, Math.max(0, map[key] ?? 1));
            const cls =
              ratio >= 0.85
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : ratio >= 0.5
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800';
            return (
              <div
                key={key}
                className={`rounded-lg border px-2 py-2.5 text-center ${cls}`}
              >
                <p className="text-[10px] font-medium">{name}</p>
                <p className="text-sm font-extrabold">{Math.round(ratio * 100)}%</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3 rounded-2xl border border-sky-200/80 bg-slate-50/70 p-4">
      <h4 className="text-sm font-bold text-navy-800">{title}</h4>
      <div className="grid grid-cols-2 gap-4">
        {renderEye('Mata Kanan', rightSeenRatio)}
        {renderEye('Mata Kiri', leftSeenRatio)}
      </div>
    </div>
  );
}

export function SparklineTrendChart({
  title,
  values,
  unit = '',
}: {
  title: string;
  values: readonly number[];
  unit?: string;
}) {
  if (values.length < 2) return null;
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const span = Math.max(0.001, maxV - minV);
  const width = 320;
  const height = 64;
  const pts = values.map((v, i) => {
    const x = 8 + (i / (values.length - 1)) * (width - 16);
    const y = height - 8 - ((v - minV) / span) * (height - 16);
    return { x, y };
  });

  return (
    <div className="space-y-1.5 rounded-xl border border-sky-200/80 bg-slate-50/70 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-navy-800">{title}</span>
        <span className="text-text-muted">
          {minV.toFixed(1)}–{maxV.toFixed(1)} {unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-14 w-full" aria-label={title}>
        <polyline
          fill="none"
          stroke="#0369a1"
          strokeWidth={2.2}
          points={pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
        />
        {pts.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r={3.2} fill="#07394c" />
        ))}
      </svg>
    </div>
  );
}
