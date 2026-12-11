import { describe, expect, it, vi } from 'vitest';

// Target `vi.mock` lama pada barrel data tetap mencegat panggilan yang lewat composition.
vi.mock('@/data/community/community-api', () => ({
  communityRequest: vi.fn(async () => ({ mocked: true })),
}));

describe('composition komunitas di bawah vi.mock barrel data', () => {
  it('communityRequest dari composition adalah mock barrel', async () => {
    const composition = await import('@/composition/community');
    const mocked = await import('@/data/community/community-api');
    expect(composition.communityRequest).toBe(mocked.communityRequest);
    await expect(composition.communityRequest('/x')).resolves.toEqual({ mocked: true });
    expect(vi.mocked(mocked.communityRequest)).toHaveBeenCalledWith('/x');
  });
});
