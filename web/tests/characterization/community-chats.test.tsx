// @vitest-environment happy-dom
import { vi } from 'vitest';
import { SCENARIOS, loadChatsHarness } from './community-chats.harness';
import { defineCommunitySuite } from './support/community-support';

// Target mock = composition komunitas (ada di BASE dan HEAD); fungsi murni tetap asli.
vi.mock('@/composition/community', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./support/community-support')).communityFake.exports,
}));

defineCommunitySuite({
  area: 'community-chats',
  title: 'characterization layar chats komunitas',
  loadScreen: loadChatsHarness,
  props: {},
  scenarios: SCENARIOS,
});
