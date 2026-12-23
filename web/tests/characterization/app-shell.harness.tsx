// Harness characterization AppShell (Task 12): peran (/me), pengalihan, persetujuan, onboarding profil, sinkron
// pengingat berkala, kontras, lipat navigasi, banner/penjaga journey, SOS. Fake merekam semua panggilan.
import { createJourneyFromScreening } from '@/domain/entities/clinical-journey';
import { clearSessionGate, SessionGateUnauthenticated, type SessionGate } from '@/data/session/session-gate';
import { createRecordingFake, type RecordedCall } from './support/recording-fake';

export const calls: RecordedCall[] = [];

export const shellState = {
  me: null as unknown,
  consentAccepted: true,
  needsOnboarding: false,
  soapFails: false,
};

export function resetShell(): void {
  shellState.me = null;
  shellState.consentAccepted = true;
  shellState.needsOnboarding = false;
  shellState.soapFails = false;
  communityFake.reset();
  appFake.reset();
  routerFake.reset();
  clearSessionGate();
}

/**
 * Pengganti `loadSessionGate` (/me/bootstrap) yang tersusun dari fake lama: peran, persetujuan, dan
 * profil dibaca paralel seperti endpoint bootstrap, sehingga semua panggilan tetap terekam.
 */
export async function fakeLoadSessionGate(): Promise<SessionGate> {
  const [me, consent, profile] = await Promise.all([
    communityFake.exports.communityRequest('/me').catch(() => null) as Promise<{ role: SessionGate['role'] } | null>,
    appFake.exports.getConsentStatus(),
    appFake.exports.getMedicalProfile(),
  ]);
  if (!me) throw new SessionGateUnauthenticated();
  return { role: me.role, consentAccepted: consent.accepted, needsOnboarding: profile.needs_onboarding };
}

export const communityFake = createRecordingFake(
  'community',
  {
    communityRequest: async (path: string) => {
      if (path === '/me' && shellState.me) return shellState.me;
      throw new Error('tidak masuk');
    },
  },
  calls,
);

export const appFake = createRecordingFake(
  'app',
  {
    getConsentStatus: async () => ({ accepted: shellState.consentAccepted }),
    getMedicalProfile: async () => ({ needs_onboarding: shellState.needsOnboarding }),
    syncRemindersWithCloud: async () => undefined,
    recordFeatureVisit: (_path: string) => undefined,
    fetchSoapPreview: async (_body: unknown) => {
      if (shellState.soapFails) throw new Error('SOAP gagal');
      return {};
    },
    recordLastSoapDate: () => undefined,
    locationAssign: (_url: string) => undefined,
    getSosConfig: async () => ({ contacts: [], countdown_seconds: 7, include_location: false }),
    triggerSosAlert: async (_body: unknown) => ({
      ok: true,
      sent_count: 1,
      failed_count: 0,
      total_active: 1,
      sent_to: [{ id: 'c-1', name: 'Kontak Uji', phone: null }],
      failed_to: [],
      location_included: false,
      dispatched_at: '2026-01-15T02:00:00.000Z',
    }),
  },
  calls,
);

export const routerFake = createRecordingFake(
  'router',
  { push: (_h: string) => undefined, replace: (_h: string) => undefined, refresh: () => undefined, back: () => undefined, prefetch: (_h: string) => undefined },
  calls,
);

export class FakeConsentRepository {
  getStatus() {
    return appFake.exports.getConsentStatus();
  }
}

export class FakeSoapClient {
  fetchSoapPreview(body: unknown) {
    return appFake.exports.fetchSoapPreview(body);
  }
}

export const ACTIVE_JOURNEY = createJourneyFromScreening(
  { recordId: 'rec-1', moduleId: 'diabetes', moduleTitle: 'Diabetes Melitus', riskLevel: 'medium', score: 7, summaryHighlight: 'Risiko sedang', handoffTriggers: [] },
  new Date('2026-01-15T01:00:00.000Z'),
);

export const PATIENT = { user_id: 'u-1', display_name: 'Budi', role: 'patient' };
export const DOCTOR = { user_id: 'd-1', display_name: 'dr. Ayu', role: 'doctor' };
export const ADMIN = { user_id: 'a-1', display_name: 'Admin', role: 'admin' };

/** Pasang `window.location.assign` perekam. */
export function installLocation(): () => void {
  const original = window.location.assign;
  Object.defineProperty(window.location, 'assign', { configurable: true, value: (url: string) => appFake.exports.locationAssign(url) });
  return () => Object.defineProperty(window.location, 'assign', { configurable: true, value: original });
}
