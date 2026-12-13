// @vitest-environment happy-dom
import { vi } from 'vitest';
import { SCENARIOS } from './community-feed.harness';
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
vi.mock('next/navigation', async (importOriginal) => {
  const support = await import('./support/community-support');
  return { ...(await importOriginal<object>()), useRouter: () => support.routerFake.exports };
});

defineCommunitySuite({
  area: 'community-feed',
  title: 'characterization layar feed komunitas',
  loadScreen: async () => (await import('@/presentation/community/community-screen')).CommunityScreen,
  props: {},
  scenarios: SCENARIOS,
});
