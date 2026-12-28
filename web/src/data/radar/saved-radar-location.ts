/** Lokasi yang dipilih manual di Radar; diingat agar tidak kembali ke tebakan Wi-Fi/IP yang meleset. */
interface RadarCoords {
  latitude: number;
  longitude: number;
}

const SAVED_LOCATION_KEY = 'bantusehat.radar.manual-location';

export interface SavedLocation extends RadarCoords {
  name: string;
}

export function readSavedLocation(): SavedLocation | null {
  try {
    const raw = window.localStorage.getItem(SAVED_LOCATION_KEY);
    const value = raw ? (JSON.parse(raw) as Partial<SavedLocation>) : null;
    return value && Number.isFinite(value.latitude) && Number.isFinite(value.longitude)
      ? { latitude: value.latitude!, longitude: value.longitude!, name: value.name ?? '' }
      : null;
  } catch {
    return null;
  }
}

export function writeSavedLocation(value: SavedLocation | null) {
  try {
    if (value) window.localStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(value));
    else window.localStorage.removeItem(SAVED_LOCATION_KEY);
  } catch {
    /* penyimpanan tidak tersedia: abaikan */
  }
}
