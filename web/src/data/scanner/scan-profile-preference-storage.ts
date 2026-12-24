import { accountScopedKey } from '@/data/storage/account-scope';
const STORAGE_KEY = 'healty.scan.includeProfile';
const CHANGE_EVENT = 'healty:scan-profile-preference';

/** Baca preferensi "sertakan data profil" dari penyimpanan perangkat; default nonaktif. */
export function readScanProfilePreference(): boolean {
  try {
    return window.localStorage.getItem(accountScopedKey(STORAGE_KEY)) === 'true';
  } catch {
    return false;
  }
}

/** Simpan preferensi dan beri tahu pendengar di tab ini; bila penyimpanan tidak ada, berlaku di memori saja. */
export function writeScanProfilePreference(value: boolean): void {
  try {
    window.localStorage.setItem(accountScopedKey(STORAGE_KEY), value ? 'true' : 'false');
  } catch {
    // Abaikan.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Berlangganan perubahan preferensi (tab ini dan tab lain). Mengembalikan fungsi berhenti. */
export function subscribeScanProfilePreference(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}
