import type { CommunityMember } from '@/domain/entities/community';

/**
 * Gerbang aplikasi (peran, persetujuan, onboarding) dalam satu request ke /me/bootstrap.
 *
 * Hanya hasil "lolos" yang disimpan: pasien yang sudah setuju dan tidak perlu onboarding,
 * atau peran non-pasien. Cache itu hanya mempercepat tampilan; pengalihan ke /consent atau
 * onboarding selalu berasal dari data segar, dan backend tetap memeriksa setiap request.
 */
export type SessionGate = {
  role: CommunityMember['role'];
  /** null bila status tidak terbaca (jangan alihkan, jangan cache). */
  consentAccepted: boolean | null;
  needsOnboarding: boolean | null;
};

const GATE_KEY = 'healty:session-gate:v1';
/** Revalidasi di latar paling sering sekali per jendela ini (navigasi beruntun tidak memicu request). */
const REVALIDATE_AFTER_MS = 60_000;

let memory: { gate: SessionGate; at: number } | null = null;
let inFlight: Promise<SessionGate> | null = null;
let lastReminderSyncAt = Number.NEGATIVE_INFINITY;

/**
 * Sinkron pengingat dibagi antar-halaman: true bila boleh sinkron sekarang (jeda minimal `gapMs`).
 * Pindah halaman tidak lagi memicu POST baru; interval, fokus, dan tab terlihat tetap memicu.
 */
export function claimReminderSync(gapMs: number, now = Date.now()): boolean {
  if (now - lastReminderSyncAt < gapMs) return false;
  lastReminderSyncAt = now;
  return true;
}

export function isGatePassed(gate: SessionGate): boolean {
  if (gate.role !== 'patient') return true;
  return gate.consentAccepted === true && gate.needsOnboarding === false;
}

export function readSessionGate(): SessionGate | null {
  if (memory) return memory.gate;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(GATE_KEY);
    if (!raw) return null;
    const gate = JSON.parse(raw) as SessionGate;
    if (!gate || typeof gate.role !== 'string' || !isGatePassed(gate)) return null;
    memory = { gate, at: 0 };
    return gate;
  } catch {
    return null;
  }
}

export function clearSessionGate(): void {
  memory = null;
  inFlight = null;
  lastReminderSyncAt = Number.NEGATIVE_INFINITY;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(GATE_KEY);
  } catch {
    // sessionStorage diblokir: cache memori sudah dibersihkan.
  }
}

function remember(gate: SessionGate): void {
  if (!isGatePassed(gate)) {
    clearSessionGate();
    return;
  }
  memory = { gate, at: Date.now() };
  try {
    window.sessionStorage.setItem(GATE_KEY, JSON.stringify(gate));
  } catch {
    // Abaikan: cache memori tetap berlaku untuk tab ini.
  }
}

type BootstrapBody = {
  member?: { role?: CommunityMember['role'] };
  consent?: { accepted?: boolean } | null;
  needs_onboarding?: boolean | null;
};

export class SessionGateUnauthenticated extends Error {}

const GET_JSON: RequestInit = { cache: 'no-store', headers: { accept: 'application/json' } };

async function optionalJson<T>(fetcher: typeof fetch, url: string): Promise<T | null> {
  try {
    const response = await fetcher(url, GET_JSON);
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Backend lama tanpa /me/bootstrap: tiga endpoint lama, tetapi paralel. */
async function fetchLegacyBody(fetcher: typeof fetch): Promise<BootstrapBody> {
  const [memberResponse, consent, profile] = await Promise.all([
    fetcher('/api/healty/community/me', GET_JSON),
    optionalJson<{ accepted?: boolean }>(fetcher, '/api/healty/privacy/consent'),
    optionalJson<{ needs_onboarding?: boolean }>(fetcher, '/api/healty/profile/medical'),
  ]);
  if (memberResponse.status === 401 || memberResponse.status === 403) throw new SessionGateUnauthenticated();
  if (!memberResponse.ok) throw new Error(`community/me ${memberResponse.status}`);
  return {
    member: (await memberResponse.json()) as BootstrapBody['member'],
    consent: consent ? { accepted: consent.accepted === true } : null,
    needs_onboarding: typeof profile?.needs_onboarding === 'boolean' ? profile.needs_onboarding : null,
  };
}

async function fetchGate(fetcher: typeof fetch): Promise<SessionGate> {
  const response = await fetcher('/api/healty/me/bootstrap', GET_JSON);
  if (response.status === 401 || response.status === 403) throw new SessionGateUnauthenticated();
  if (!response.ok && response.status !== 404) throw new Error(`bootstrap ${response.status}`);
  const body = response.status === 404
    ? await fetchLegacyBody(fetcher)
    : ((await response.json()) as BootstrapBody);
  const role = body.member?.role;
  if (!role) throw new Error('bootstrap tanpa peran');
  return {
    role,
    consentAccepted: body.consent ? body.consent.accepted === true : null,
    needsOnboarding: typeof body.needs_onboarding === 'boolean' ? body.needs_onboarding : null,
  };
}

/**
 * Ambil gerbang segar (satu request bersama untuk semua pemanggil yang bersamaan).
 * `force` diabaikan jendela revalidasi; tanpanya hasil segar <60 dtk dipakai ulang.
 */
export function loadSessionGate(options: { force?: boolean; fetcher?: typeof fetch } = {}): Promise<SessionGate> {
  if (!options.force && memory && Date.now() - memory.at < REVALIDATE_AFTER_MS) {
    return Promise.resolve(memory.gate);
  }
  if (inFlight) return inFlight;
  const request = fetchGate(options.fetcher ?? fetch)
    .then((gate) => {
      remember(gate);
      return gate;
    })
    .catch((error: unknown) => {
      if (error instanceof SessionGateUnauthenticated) clearSessionGate();
      throw error;
    })
    .finally(() => {
      if (inFlight === request) inFlight = null;
    });
  inFlight = request;
  return request;
}
