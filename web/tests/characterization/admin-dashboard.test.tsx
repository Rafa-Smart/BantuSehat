// @vitest-environment happy-dom
import { vi } from 'vitest';
import { SCENARIOS } from './admin-dashboard.harness';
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
  area: 'admin-dashboard',
  title: 'characterization dashboard admin',
  loadScreen: async () => (await import('@/presentation/community/admin-dashboard')).AdminDashboard,
  props: {},
  scenarios: SCENARIOS,
});
