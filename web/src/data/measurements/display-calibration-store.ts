const STORAGE_KEY = 'bantusehat.display_calibration.v1';

export const REFERENCE_CARD_WIDTH_MM = 85.6;

export interface DisplayCalibrationData {
  pixelsPerMm: number;
  calibratedAt: string;
}

let cachedCalibration: DisplayCalibrationData | null = null;

export function readDisplayCalibration(): DisplayCalibrationData | null {
  if (cachedCalibration) return cachedCalibration;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DisplayCalibrationData>;
    if (
      typeof parsed.pixelsPerMm === 'number' &&
      Number.isFinite(parsed.pixelsPerMm) &&
      parsed.pixelsPerMm >= 1.5 &&
      parsed.pixelsPerMm <= 30
    ) {
      cachedCalibration = {
        pixelsPerMm: parsed.pixelsPerMm,
        calibratedAt:
          typeof parsed.calibratedAt === 'string'
            ? parsed.calibratedAt
            : new Date().toISOString(),
      };
      return cachedCalibration;
    }
  } catch {
    // Ignore storage read errors in restricted browsers.
  }
  return null;
}

export function saveDisplayCalibration(pixelsPerMm: number): DisplayCalibrationData {
  const clamped = Math.min(30, Math.max(1.5, pixelsPerMm));
  const data: DisplayCalibrationData = {
    pixelsPerMm: Number(clamped.toFixed(3)),
    calibratedAt: new Date().toISOString(),
  };
  cachedCalibration = data;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Keep in-memory cache even if localStorage is blocked.
    }
  }
  return data;
}

export function clearDisplayCalibration(): void {
  cachedCalibration = null;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage clear errors.
    }
  }
}
