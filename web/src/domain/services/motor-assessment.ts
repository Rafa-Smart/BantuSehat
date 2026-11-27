export interface SpiralPoint {
  x: number;
  y: number;
  timestampMs: number;
}

export interface SpiralSummary {
  meanRadialErrorPx: number;
  maxRadialErrorPx: number;
  durationMs: number;
  meanSpeedPxPerSec: number;
}

export function analyzeArchimedesSpiral(
  points: readonly SpiralPoint[],
  centerX: number,
  centerY: number,
  aStartRadius = 8,
  bPerRadian = 6,
): SpiralSummary {
  if (points.length < 2) {
    return {
      meanRadialErrorPx: 0,
      maxRadialErrorPx: 0,
      durationMs: 0,
      meanSpeedPxPerSec: 0,
    };
  }

  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) {
    return {
      meanRadialErrorPx: 0,
      maxRadialErrorPx: 0,
      durationMs: 0,
      meanSpeedPxPerSec: 0,
    };
  }

  let prevAngle = Math.atan2(first.y - centerY, first.x - centerX);
  let unwrappedTheta = prevAngle;
  let sumErr = 0;
  let maxErr = 0;
  let totalPath = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!p) continue;
    const dx = p.x - centerX;
    const dy = p.y - centerY;
    const rActual = Math.sqrt(dx * dx + dy * dy);
    const rawAngle = Math.atan2(dy, dx);

    if (i > 0) {
      let delta = rawAngle - prevAngle;
      while (delta > Math.PI) delta -= 2 * Math.PI;
      while (delta < -Math.PI) delta += 2 * Math.PI;
      unwrappedTheta += delta;
      prevAngle = rawAngle;

      const prev = points[i - 1];
      if (prev) {
        const segDx = p.x - prev.x;
        const segDy = p.y - prev.y;
        totalPath += Math.sqrt(segDx * segDx + segDy * segDy);
      }
    }

    const thetaFromZero = Math.max(0, Math.abs(unwrappedTheta));
    const rIdeal = aStartRadius + bPerRadian * thetaFromZero;
    const err = Math.abs(rActual - rIdeal);
    sumErr += err;
    if (err > maxErr) maxErr = err;
  }

  const durationMs = Math.max(1, last.timestampMs - first.timestampMs);
  const meanSpeed = totalPath / (durationMs / 1000);

  return {
    meanRadialErrorPx: Number((sumErr / points.length).toFixed(2)),
    maxRadialErrorPx: Number(maxErr.toFixed(2)),
    durationMs,
    meanSpeedPxPerSec: Number(meanSpeed.toFixed(1)),
  };
}

export interface TappingSummary {
  totalTaps: number;
  meanItiMs: number;
  itiCvPct: number;
  fatigueRatio: number;
}

export function analyzeFingerTapping(tapTimestampsMs: readonly number[]): TappingSummary {
  const count = tapTimestampsMs.length;
  if (count < 2) {
    return {
      totalTaps: count,
      meanItiMs: 0,
      itiCvPct: 0,
      fatigueRatio: 1,
    };
  }

  const itis: number[] = [];
  for (let i = 1; i < count; i++) {
    const cur = tapTimestampsMs[i];
    const prev = tapTimestampsMs[i - 1];
    if (cur !== undefined && prev !== undefined) {
      const diff = cur - prev;
      if (diff > 0) itis.push(diff);
    }
  }

  if (itis.length === 0) {
    return {
      totalTaps: count,
      meanItiMs: 0,
      itiCvPct: 0,
      fatigueRatio: 1,
    };
  }

  const mean = itis.reduce((a, b) => a + b, 0) / itis.length;
  const variance = itis.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / itis.length;
  const std = Math.sqrt(variance);
  const cvPct = mean > 0 ? (std / mean) * 100 : 0;

  let fatigueRatio = 1;
  if (itis.length >= 4) {
    const half = Math.floor(itis.length / 2);
    const firstSlice = itis.slice(0, half);
    const secondSlice = itis.slice(half);
    const firstMean = firstSlice.reduce((a, b) => a + b, 0) / firstSlice.length;
    const secondMean = secondSlice.reduce((a, b) => a + b, 0) / secondSlice.length;
    if (firstMean > 0) {
      fatigueRatio = secondMean / firstMean;
    }
  }

  return {
    totalTaps: count,
    meanItiMs: Number(mean.toFixed(1)),
    itiCvPct: Number(cvPct.toFixed(1)),
    fatigueRatio: Number(fatigueRatio.toFixed(2)),
  };
}
