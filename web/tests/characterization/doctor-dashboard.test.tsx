// @vitest-environment happy-dom
import { vi } from 'vitest';
import { SCENARIOS } from './doctor-dashboard.harness';
import { defineCommunitySuite } from './support/community-support';

// Target mock = composition komunitas dan SOAP (ada di BASE dan HEAD); fungsi murni tetap asli.
vi.mock('@/composition/community', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./support/community-support')).communityFake.exports,
}));
vi.mock('@/composition/soap', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./support/community-support')).soapFake.exports,
}));

defineCommunitySuite({
  area: 'doctor-dashboard',
  title: 'characterization dashboard dokter',
  loadScreen: async () => (await import('@/presentation/community/doctor-dashboard')).DoctorDashboard,
  props: {},
  scenarios: SCENARIOS,
});
