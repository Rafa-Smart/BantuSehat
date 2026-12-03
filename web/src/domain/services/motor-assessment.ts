export interface SpiralPoint {
  x: number;
  y: number;
  timestampMs: number;
}

export interface SpiralSummary {
  meanRadialErrorPx: number;
  rmsRadialErrorPx: number;
  maxRadialErrorPx: number;
  durationMs: number;
  meanSpeedPxPerSec: number;
  speedCvPct: number;
  dominantTremorHz: number;
  tremorBandRatio: number;
  pointErrorsPx: number[];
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
      rmsRadialErrorPx: 0,
      maxRadialErrorPx: 0,
      durationMs: 0,
      meanSpeedPxPerSec: 0,
      speedCvPct: 0,
      dominantTremorHz: 0,
      tremorBandRatio: 0,
      pointErrorsPx: [],
    };
  }

  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) {
    return {
      meanRadialErrorPx: 0,
      rmsRadialErrorPx: 0,
      maxRadialErrorPx: 0,
      durationMs: 0,
      meanSpeedPxPerSec: 0,
      speedCvPct: 0,
      dominantTremorHz: 0,
      tremorBandRatio: 0,
      pointErrorsPx: [],
    };
  }

  const signedDeviations: number[] = [];
  const absErrors: number[] = [];
  const segSpeeds: number[] = [];
  let sumErr = 0;
  let sumSqErr = 0;
  let maxErr = 0;
  let totalPath = 0;

  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (!p) continue;
    const dx = p.x - centerX;
    const dy = p.y - centerY;
    const rActual = Math.hypot(dx, dy);
    let anglePos = Math.atan2(dy, dx);
    if (anglePos < 0) anglePos += 2 * Math.PI;

    let bestSigned = Infinity;
    for (let k = 0; k <= 2; k += 1) {
      const thetaCandidate = anglePos + 2 * Math.PI * k;
      const rIdeal = aStartRadius + bPerRadian * thetaCandidate;
      const signed = rActual - rIdeal;
      if (Math.abs(signed) < Math.abs(bestSigned)) {
        bestSigned = signed;
      }
    }
    const err = Math.abs(bestSigned);
    signedDeviations.push(bestSigned);
    absErrors.push(err);
    sumErr += err;
    sumSqErr += err * err;
    if (err > maxErr) maxErr = err;

    if (i > 0) {
      const prev = points[i - 1];
      if (prev) {
        const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
        totalPath += dist;
        const dtSec = (p.timestampMs - prev.timestampMs) / 1000;
        if (dtSec > 0.002) segSpeeds.push(dist / dtSec);
      }
    }
  }

  const durationMs = Math.max(1, last.timestampMs - first.timestampMs);
  const meanSpeed = totalPath / (durationMs / 1000);

  let speedCvPct = 0;
  if (segSpeeds.length >= 4) {
    const sMean = segSpeeds.reduce((a, b) => a + b, 0) / segSpeeds.length;
    if (sMean > 0.1) {
      const sVar = segSpeeds.reduce((acc, v) => acc + (v - sMean) ** 2, 0) / segSpeeds.length;
      speedCvPct = (Math.sqrt(sVar) / sMean) * 100;
    }
  }

  const spectral = computeSpiralTremorSpectrum(points, signedDeviations, durationMs);

  return {
    meanRadialErrorPx: Number((sumErr / points.length).toFixed(2)),
    rmsRadialErrorPx: Number(Math.sqrt(sumSqErr / points.length).toFixed(2)),
    maxRadialErrorPx: Number(maxErr.toFixed(2)),
    durationMs,
    meanSpeedPxPerSec: Number(meanSpeed.toFixed(1)),
    speedCvPct: Number(speedCvPct.toFixed(1)),
    dominantTremorHz: Number(spectral.peakHz.toFixed(1)),
    tremorBandRatio: Number(spectral.bandRatio.toFixed(2)),
    pointErrorsPx: absErrors,
  };
}

function computeSpiralTremorSpectrum(
  points: readonly SpiralPoint[],
  deviations: readonly number[],
  durationMs: number,
): { peakHz: number; bandRatio: number } {
  if (points.length < 24 || durationMs < 1200) {
    return { peakHz: 0, bandRatio: 0 };
  }
  const sampleHz = 40;
  const n = Math.min(256, Math.max(32, Math.round((durationMs / 1000) * sampleHz)));
  const t0 = points[0]?.timestampMs ?? 0;
  const uniform: number[] = new Array<number>(n).fill(0);
  let srcIdx = 0;

  for (let i = 0; i < n; i += 1) {
    const targetT = t0 + (i * durationMs) / (n - 1);
    while (srcIdx + 1 < points.length && (points[srcIdx + 1]?.timestampMs ?? 0) < targetT) {
      srcIdx += 1;
    }
    const p0 = points[srcIdx];
    const p1 = points[srcIdx + 1];
    if (!p0 || !p1) {
      uniform[i] = deviations[deviations.length - 1] ?? 0;
    } else {
      const span = Math.max(1, p1.timestampMs - p0.timestampMs);
      const frac = Math.max(0, Math.min(1, (targetT - p0.timestampMs) / span));
      const d0 = deviations[srcIdx] ?? 0;
      const d1 = deviations[srcIdx + 1] ?? d0;
      uniform[i] = d0 + frac * (d1 - d0);
    }
  }

  const mean = uniform.reduce((a, b) => a + b, 0) / n;
  const windowed = uniform.map((v, i) => {
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    return (v - mean) * hann;
  });

  const effectiveSampleHz = (n - 1) / Math.max(0.5, durationMs / 1000);
  const minBin = Math.max(1, Math.ceil((1 * n) / effectiveSampleHz));
  const maxBin = Math.min(Math.floor(n / 2), Math.floor((15 * n) / effectiveSampleHz));
  let totalPower = 0;
  let tremorBandPower = 0;
  let bestPower = -1;
  let bestHz = 0;

  for (let bin = minBin; bin <= maxBin; bin += 1) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i += 1) {
      const w = windowed[i] ?? 0;
      const angle = (2 * Math.PI * bin * i) / n;
      re += w * Math.cos(angle);
      im -= w * Math.sin(angle);
    }
    const power = re * re + im * im;
    const freq = (bin * effectiveSampleHz) / n;
    totalPower += power;
    if (freq >= 3 && freq <= 12) {
      tremorBandPower += power;
      if (power > bestPower) {
        bestPower = power;
        bestHz = freq;
      }
    }
  }

  return {
    peakHz: bestHz,
    bandRatio: totalPower > 0 ? Math.min(1, Math.max(0, tremorBandPower / totalPower)) : 0,
  };
}

export interface TappingSummary {
  totalTaps: number;
  frequencyHz: number;
  meanItiMs: number;
  itiCvPct: number;
  fatigueRatio: number;
  fatigueSlopePerBin: number;
  hesitationCount: number;
  binCounts5: number[];
}

export function analyzeFingerTapping(
  tapTimestampsMs: readonly number[],
  durationSec = 10,
): TappingSummary {
  const count = tapTimestampsMs.length;
  if (count < 2) {
    return {
      totalTaps: count,
      frequencyHz: Number((count / Math.max(1, durationSec)).toFixed(2)),
      meanItiMs: 0,
      itiCvPct: 0,
      fatigueRatio: 1,
      fatigueSlopePerBin: 0,
      hesitationCount: 0,
      binCounts5: [0, 0, 0, 0, 0],
    };
  }

  const itis: number[] = [];
  for (let i = 1; i < count; i += 1) {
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
      frequencyHz: Number((count / Math.max(1, durationSec)).toFixed(2)),
      meanItiMs: 0,
      itiCvPct: 0,
      fatigueRatio: 1,
      fatigueSlopePerBin: 0,
      hesitationCount: 0,
      binCounts5: [0, 0, 0, 0, 0],
    };
  }

  const mean = itis.reduce((a, b) => a + b, 0) / itis.length;
  const variance = itis.reduce((acc, v) => acc + (v - mean) ** 2, 0) / itis.length;
  const std = Math.sqrt(variance);
  const cvPct = mean > 0 ? (std / mean) * 100 : 0;

  const sortedIti = [...itis].sort((a, b) => a - b);
  const medianIti = sortedIti[Math.floor(sortedIti.length / 2)] ?? mean;
  const hesitationCount = itis.filter((d) => d > medianIti * 2 && d >= 350).length;

  let fatigueRatio = 1;
  if (itis.length >= 4) {
    const half = Math.floor(itis.length / 2);
    const firstSlice = itis.slice(0, half);
    const secondSlice = itis.slice(half);
    const firstMean = firstSlice.reduce((a, b) => a + b, 0) / firstSlice.length;
    const secondMean = secondSlice.reduce((a, b) => a + b, 0) / secondSlice.length;
    if (firstMean > 0) fatigueRatio = secondMean / firstMean;
  }

  const bins = [0, 0, 0, 0, 0];
  const startMs = tapTimestampsMs[0] ?? 0;
  const binWidthMs = Math.max(400, Math.floor((durationSec * 1000) / 5));
  for (const ts of tapTimestampsMs) {
    const idx = Math.max(0, Math.min(4, Math.floor((ts - startMs) / binWidthMs)));
    bins[idx] = (bins[idx] ?? 0) + 1;
  }
  const meanBin = bins.reduce((a, b) => a + b, 0) / 5;
  let cov = 0;
  for (let i = 0; i < 5; i += 1) {
    cov += (i - 2) * ((bins[i] ?? 0) - meanBin);
  }
  const slope = cov / 10;

  return {
    totalTaps: count,
    frequencyHz: Number((count / Math.max(1, durationSec)).toFixed(2)),
    meanItiMs: Number(mean.toFixed(1)),
    itiCvPct: Number(cvPct.toFixed(1)),
    fatigueRatio: Number(fatigueRatio.toFixed(2)),
    fatigueSlopePerBin: Number(slope.toFixed(2)),
    hesitationCount,
    binCounts5: bins,
  };
}

export function computeAsymmetryPct(rightValue: number, leftValue: number): number {
  const denom = Math.max(Math.abs(rightValue), Math.abs(leftValue));
  if (denom <= 0.0001) return 0;
  return Number((((Math.abs(rightValue - leftValue)) / denom) * 100).toFixed(1));
}
