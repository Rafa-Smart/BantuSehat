import { emptyCooldown, type CooldownState } from '@/domain/security/escalating-cooldown';

const key = (name: string) => `healty.cooldown.${name}`;

/** Status pembatas disimpan di perangkat agar muat ulang halaman tidak membuka kunci. */
export function loadCooldown(name: string): CooldownState {
  try {
    const raw = window.localStorage.getItem(key(name));
    return raw ? { ...emptyCooldown(), ...(JSON.parse(raw) as Partial<CooldownState>) } : emptyCooldown();
  } catch { return emptyCooldown(); }
}

export function saveCooldown(name: string, state: CooldownState): void {
  try { window.localStorage.setItem(key(name), JSON.stringify(state)); } catch { /* penyimpanan diblok: pembatas tetap jalan di memori */ }
}
