// @vitest-environment happy-dom
import { vi } from 'vitest';
import { SCENARIOS } from './video-call.harness';
import { defineCommunitySuite } from './support/community-support';

// Target mock = composition komunitas dan SOAP (ada di BASE dan HEAD); `@daily-co/daily-js` diganti fake perekam.
vi.mock('@/composition/community', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./support/community-support')).communityFake.exports,
}));
vi.mock('@/composition/soap', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./support/community-support')).soapFake.exports,
}));
vi.mock('@daily-co/daily-js', async () => ({ default: (await import('./video-call.harness')).dailyFake }));

defineCommunitySuite({
  area: 'video-call',
  title: 'characterization layar video call',
  loadScreen: async () => (await import('@/presentation/community/video-call-screen')).VideoCallScreen,
  props: { appointmentId: 'a-1' },
  scenarios: SCENARIOS,
});
