import { describe, expect, it } from 'vitest';
import { CSRF_HEADER, isRequestAllowed } from '@/core/security/csrf';

const headers = (values: Record<string, string>) => new Headers(values);

describe('isRequestAllowed', () => {
  it('mengizinkan metode aman tanpa header apa pun', () => {
    expect(isRequestAllowed('GET', headers({}))).toBe(true);
    expect(isRequestAllowed('HEAD', headers({}))).toBe(true);
  });

  it('menolak mutasi tanpa header CSRF', () => {
    const h = headers({ origin: 'http://localhost:3000', host: 'localhost:3000' });
    expect(isRequestAllowed('POST', h)).toBe(false);
  });

  it('mengizinkan mutasi dengan header CSRF dan origin sama', () => {
    const h = headers({ [CSRF_HEADER]: '1', origin: 'http://localhost:3000', host: 'localhost:3000' });
    expect(isRequestAllowed('POST', h)).toBe(true);
    expect(isRequestAllowed('delete', h)).toBe(true);
  });

  it('menolak origin berbeda atau hilang', () => {
    const other = headers({ [CSRF_HEADER]: '1', origin: 'https://evil.example', host: 'localhost:3000' });
    expect(isRequestAllowed('POST', other)).toBe(false);
    const missing = headers({ [CSRF_HEADER]: '1', host: 'localhost:3000' });
    expect(isRequestAllowed('POST', missing)).toBe(false);
  });

  it('memakai x-forwarded-host bila ada', () => {
    const h = headers({
      [CSRF_HEADER]: '1',
      origin: 'https://app.example',
      host: 'internal:3000',
      'x-forwarded-host': 'app.example',
    });
    expect(isRequestAllowed('POST', h)).toBe(true);
  });
});
