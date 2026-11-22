import type { cookies } from 'next/headers';
import type { CookieStore } from './session-cookies';

type NextCookieJar = Awaited<ReturnType<typeof cookies>>;

/** Adaptor cookie Next.js (route handler) ke antarmuka CookieStore yang bisa diuji. */
export function fromNextCookies(jar: NextCookieJar): CookieStore {
  return {
    get: (name) => jar.get(name)?.value,
    set: (name, value, options) => {
      jar.set(name, value, options);
    },
    delete: (name) => {
      jar.delete(name);
    },
  };
}
