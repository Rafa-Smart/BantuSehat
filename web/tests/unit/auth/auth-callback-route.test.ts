import { describe, expect, it } from 'vitest';
import { GET } from '@/app/api/auth/callback/route';

describe('OAuth Callback Route', () => {
  it('redirects with error parameter if code is missing', async () => {
    const request = new Request('http://localhost:3000/api/auth/callback');
    const response = await GET(request);
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/login?error=missing_code');
  });

  it('redirects with error parameter if OAuth error is returned in query', async () => {
    const request = new Request('http://localhost:3000/api/auth/callback?error=access_denied&error_description=User+cancelled');
    const response = await GET(request);
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/login?error=access_denied');
  });
});
