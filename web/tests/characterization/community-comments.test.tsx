// @vitest-environment happy-dom
import { vi } from 'vitest';
import { SCENARIOS, loadCommentThreadHarness } from './community-comments.harness';
import { defineCommunitySuite } from './support/community-support';

// Target mock = composition komunitas (ada di BASE dan HEAD); fungsi murni (buildCommentTree) tetap asli.
vi.mock('@/composition/community', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./support/community-support')).communityFake.exports,
}));

defineCommunitySuite({
  area: 'community-comments',
  title: 'characterization CommentThread',
  loadScreen: loadCommentThreadHarness,
  props: {},
  scenarios: SCENARIOS,
});
