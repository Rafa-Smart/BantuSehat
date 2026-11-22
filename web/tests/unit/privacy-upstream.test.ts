import { describe, expect, it } from 'vitest';
import { resolveUpstreamUrl } from '@/core/network/upstream';

describe('Privacy Upstream Resolution via BFF', () => {
  const base = 'https://rafa-smart-ai-healty-backend.hf.space/api/v1';

  it('resolves privacy/consent path successfully', () => {
    const url = resolveUpstreamUrl(base, ['privacy', 'consent']);
    expect(url?.toString()).toBe('https://rafa-smart-ai-healty-backend.hf.space/api/v1/privacy/consent');
  });

  it('resolves privacy/consent/withdraw path successfully', () => {
    const url = resolveUpstreamUrl(base, ['privacy', 'consent', 'withdraw']);
    expect(url?.toString()).toBe('https://rafa-smart-ai-healty-backend.hf.space/api/v1/privacy/consent/withdraw');
  });

  it('resolves auth/me path successfully for account deletion', () => {
    const url = resolveUpstreamUrl(base, ['auth', 'me']);
    expect(url?.toString()).toBe('https://rafa-smart-ai-healty-backend.hf.space/api/v1/auth/me');
  });

  it('rejects disallowed path traversal or segments', () => {
    expect(resolveUpstreamUrl(base, ['privacy', '..', 'admin'])).toBeNull();
    expect(resolveUpstreamUrl(base, ['unknown', 'route'])).toBeNull();
  });
});
