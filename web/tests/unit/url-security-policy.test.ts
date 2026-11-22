import { describe, expect, it } from 'vitest';
import { isAllowedRequestUrl, normalizeBaseUrl } from '@/core/network/url-security-policy';

describe('url-security-policy', () => {
  it('mengizinkan https', () => {
    expect(isAllowedRequestUrl(new URL('https://a.example/x'), false)).toBe(true);
  });

  it('menolak http jarak jauh', () => {
    expect(isAllowedRequestUrl(new URL('http://a.example'), true)).toBe(false);
  });

  it('mengizinkan http localhost hanya bila allowLocalHttp', () => {
    expect(isAllowedRequestUrl(new URL('http://localhost:8000'), true)).toBe(true);
    expect(isAllowedRequestUrl(new URL('http://127.0.0.1:8000'), true)).toBe(true);
    expect(isAllowedRequestUrl(new URL('http://localhost:8000'), false)).toBe(false);
  });

  it('menolak URL dengan userinfo', () => {
    expect(isAllowedRequestUrl(new URL('https://user:pw@a.example'), false)).toBe(false);
  });

  it('normalizeBaseUrl memangkas slash akhir dan menolak query/hash/sampah', () => {
    expect(normalizeBaseUrl(' https://a.example/api/v1/// ', false)).toBe('https://a.example/api/v1');
    expect(normalizeBaseUrl('https://a.example?x=1', false)).toBeNull();
    expect(normalizeBaseUrl('https://a.example#f', false)).toBeNull();
    expect(normalizeBaseUrl('bukan url', false)).toBeNull();
    expect(normalizeBaseUrl('http://a.example', true)).toBeNull();
  });
});
