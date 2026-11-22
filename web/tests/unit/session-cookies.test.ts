import { describe, expect, it } from 'vitest';
import {
  SESSION_COOKIES,
  clearSession,
  readStoredSession,
  writeSession,
  type CookieOptions,
  type CookieStore,
} from '@/data/auth/session-cookies';

function memoryStore() {
  const values = new Map<string, string>();
  const options = new Map<string, CookieOptions>();
  const store: CookieStore = {
    get: (name) => values.get(name),
    set: (name, value, opts) => {
      values.set(name, value);
      options.set(name, opts);
    },
    delete: (name) => {
      values.delete(name);
    },
  };
  return { store, values, options };
}

const NOW = 1_000_000;
const session = { accessToken: 'at', refreshToken: 'rt', expiresAt: NOW + 3_600_000 };

describe('session cookies', () => {
  it('menulis tiga cookie httpOnly/lax dengan umur sesuai', () => {
    const { store, options } = memoryStore();
    writeSession(store, session, true, NOW);
    const access = options.get(SESSION_COOKIES.access);
    expect(access).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 3600 });
    expect(options.get(SESSION_COOKIES.refresh)?.maxAge).toBe(60 * 60 * 24 * 30);
    expect(options.get(SESSION_COOKIES.expires)?.httpOnly).toBe(true);
  });

  it('menulis secure=false bila diminta (localhost http)', () => {
    const { store, options } = memoryStore();
    writeSession(store, session, false, NOW);
    expect(options.get(SESSION_COOKIES.access)?.secure).toBe(false);
  });

  it('membaca kembali sesi yang ditulis', () => {
    const { store } = memoryStore();
    writeSession(store, session, true, NOW);
    expect(readStoredSession(store)).toEqual({ accessToken: 'at', refreshToken: 'rt', expiresAt: NOW + 3_600_000 });
  });

  it('access token boleh hilang selama refresh token ada', () => {
    const { store, values } = memoryStore();
    writeSession(store, session, true, NOW);
    values.delete(SESSION_COOKIES.access);
    expect(readStoredSession(store)?.accessToken).toBeNull();
  });

  it('mengembalikan null bila refresh token atau expires tidak valid', () => {
    const empty = memoryStore();
    expect(readStoredSession(empty.store)).toBeNull();
    const bad = memoryStore();
    writeSession(bad.store, session, true, NOW);
    bad.values.set(SESSION_COOKIES.expires, 'abc');
    expect(readStoredSession(bad.store)).toBeNull();
  });

  it('clearSession menghapus semua cookie sesi', () => {
    const { store, values } = memoryStore();
    writeSession(store, session, true, NOW);
    clearSession(store);
    expect(values.size).toBe(0);
  });
});
