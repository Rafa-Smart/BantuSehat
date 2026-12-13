// Harness characterization BFF auth (Task 2): menjalankan route handler dengan cookie jar perekam
// dan fetch upstream palsu, lalu mengembalikan rekaman yang dibandingkan dengan golden.
// Modul route diimpor dinamis SETELAH env dan jam dibekukan, karena env, repositori, dan
// resolver sesi dibuat sekali di level modul (dan menangkap `Date.now` saat dibuat).

export const FROZEN_NOW = new Date('2026-01-15T09:00:00+07:00');

export const TEST_ENV = {
  HEALTY_API_URL: 'https://api.test/api/v1',
  SUPABASE_URL: 'https://supabase.test',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  COOKIE_SECURE: 'true',
} as const;

type JarCall =
  | { op: 'get'; name: string; found: boolean }
  | { op: 'getAll'; names: string[] }
  | { op: 'set'; name: string; value: string; options: unknown }
  | { op: 'delete'; name: string };

export class RecordingJar {
  readonly calls: JarCall[] = [];
  private readonly values: Map<string, string>;

  constructor(initial: Record<string, string>) {
    this.values = new Map(Object.entries(initial));
  }

  get(name: string): { name: string; value: string } | undefined {
    const value = this.values.get(name);
    this.calls.push({ op: 'get', name, found: value !== undefined });
    return value === undefined ? undefined : { name, value };
  }

  getAll(): Array<{ name: string; value: string }> {
    const all = [...this.values.entries()].map(([name, value]) => ({ name, value }));
    this.calls.push({ op: 'getAll', names: all.map((c) => c.name) });
    return all;
  }

  set(name: string, value: string, options?: unknown): void {
    this.calls.push({ op: 'set', name, value, options: options ?? null });
    this.values.set(name, value);
  }

  delete(name: string): void {
    this.calls.push({ op: 'delete', name });
    this.values.delete(name);
  }
}

let activeJar: RecordingJar | null = null;

/** Dipakai mock `next/headers` di berkas tes. */
export function currentJar(): RecordingJar {
  if (!activeJar) throw new Error('cookie jar belum disiapkan');
  return activeJar;
}

type UpstreamReply =
  | { status: number; json: unknown }
  | { status: number; text: string; contentType?: string }
  | { throws: string };

interface Scenario {
  name: string;
  route: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  csrf?: boolean;
  body?: unknown;
  cookies?: Record<string, string>;
  upstream?: UpstreamReply[];
}

function base64Url(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Token mirip JWT; hanya payload yang dibaca BFF. */
export function token(sub: string, extra: Record<string, unknown> = {}): string {
  const payload = {
    sub,
    email: `${sub}@contoh.id`,
    user_metadata: { full_name: `Pasien ${sub}` },
    app_metadata: { provider: 'email' },
    ...extra,
  };
  return `${base64Url('{"alg":"none"}')}.${base64Url(JSON.stringify(payload))}.sig`;
}

const NOW_MS = FROZEN_NOW.getTime();
const FRESH_EXP = String(NOW_MS + 30 * 60_000);
const STALE_EXP = String(NOW_MS + 10_000);

function rootCookies(sub: string, exp = FRESH_EXP): Record<string, string> {
  return { healty_at: token(sub), healty_rt: `rt-root-${sub}`, healty_exp: exp };
}

function tokenReply(sub: string, refresh = `rt-new-${sub}`): UpstreamReply {
  return { status: 200, json: { access_token: token(sub), refresh_token: refresh, expires_in: 3600 } };
}

const LABEL_OK: UpstreamReply = { status: 200, json: { account_label: 'Rumah' } };

export const SCENARIOS: Scenario[] = [
  // account-label GET
  { name: 'label GET userId tidak valid', route: 'auth/account-label', method: 'GET', path: '/api/auth/account-label?userId=bad!id' },
  { name: 'label GET tanpa userId', route: 'auth/account-label', method: 'GET', path: '/api/auth/account-label' },
  { name: 'label GET tanpa sesi', route: 'auth/account-label', method: 'GET', path: '/api/auth/account-label?userId=u1' },
  {
    name: 'label GET sesi root cocok', route: 'auth/account-label', method: 'GET', path: '/api/auth/account-label?userId=u1',
    cookies: rootCookies('u1'), upstream: [LABEL_OK],
  },
  {
    name: 'label GET sesi root cocok tetapi kedaluwarsa (refresh root)', route: 'auth/account-label', method: 'GET',
    path: '/api/auth/account-label?userId=u1', cookies: { ...rootCookies('u1', STALE_EXP), healty_account_rt_u1: 'rt-acc-u1' },
    upstream: [tokenReply('u1'), LABEL_OK],
  },
  {
    name: 'label GET refresh lewat cookie akun', route: 'auth/account-label', method: 'GET',
    path: '/api/auth/account-label?userId=u1', cookies: { ...rootCookies('u2'), healty_account_rt_u1: 'rt-acc-u1' },
    upstream: [tokenReply('u1'), LABEL_OK],
  },
  {
    name: 'label GET migrasi sesi lama tanpa cookie akun', route: 'auth/account-label', method: 'GET',
    path: '/api/auth/account-label?userId=u1', cookies: { healty_rt: 'rt-root-u1', healty_exp: STALE_EXP },
    upstream: [tokenReply('u1'), LABEL_OK],
  },
  {
    name: 'label GET cookie akun milik identitas lain', route: 'auth/account-label', method: 'GET',
    path: '/api/auth/account-label?userId=u1', cookies: { healty_account_rt_u1: 'rt-acc-u1' },
    upstream: [tokenReply('u9')],
  },
  {
    name: 'label GET refresh cookie akun ditolak', route: 'auth/account-label', method: 'GET',
    path: '/api/auth/account-label?userId=u1', cookies: { healty_account_rt_u1: 'rt-acc-u1' },
    upstream: [{ status: 400, json: { error: 'invalid_grant' } }],
  },
  {
    name: 'label GET upstream !ok', route: 'auth/account-label', method: 'GET', path: '/api/auth/account-label?userId=u1',
    cookies: rootCookies('u1'), upstream: [{ status: 500, json: { detail: 'Server sibuk.' } }],
  },
  {
    name: 'label GET label bukan string', route: 'auth/account-label', method: 'GET', path: '/api/auth/account-label?userId=u1',
    cookies: rootCookies('u1'), upstream: [{ status: 200, json: { account_label: 42 } }],
  },
  {
    name: 'label GET upstream bukan JSON', route: 'auth/account-label', method: 'GET', path: '/api/auth/account-label?userId=u1',
    cookies: rootCookies('u1'), upstream: [{ status: 200, text: 'oke', contentType: 'text/plain' }],
  },
  {
    name: 'label GET upstream tidak terjangkau', route: 'auth/account-label', method: 'GET', path: '/api/auth/account-label?userId=u1',
    cookies: rootCookies('u1'), upstream: [{ throws: 'network down' }],
  },
  // account-label PUT
  {
    name: 'label PUT CSRF ditolak', route: 'auth/account-label', method: 'PUT', path: '/api/auth/account-label', csrf: false,
    body: { userId: 'u1', accountLabel: 'Kantor' }, cookies: rootCookies('u1'),
  },
  { name: 'label PUT userId tidak valid', route: 'auth/account-label', method: 'PUT', path: '/api/auth/account-label', body: { userId: 'a b', accountLabel: 'Kantor' } },
  { name: 'label PUT label bukan string', route: 'auth/account-label', method: 'PUT', path: '/api/auth/account-label', body: { userId: 'u1', accountLabel: 7 } },
  {
    name: 'label PUT label terlalu panjang', route: 'auth/account-label', method: 'PUT', path: '/api/auth/account-label',
    body: { userId: 'u1', accountLabel: 'x'.repeat(129) },
  },
  { name: 'label PUT tanpa sesi', route: 'auth/account-label', method: 'PUT', path: '/api/auth/account-label', body: { userId: 'u1', accountLabel: 'Kantor' } },
  {
    name: 'label PUT sesi root cocok', route: 'auth/account-label', method: 'PUT', path: '/api/auth/account-label',
    body: { userId: 'u1', accountLabel: 'Kantor' }, cookies: rootCookies('u1'), upstream: [{ status: 200, json: { account_label: 'Kantor' } }],
  },
  {
    name: 'label PUT refresh lewat cookie akun', route: 'auth/account-label', method: 'PUT', path: '/api/auth/account-label',
    body: { userId: 'u1', accountLabel: 'Kantor' }, cookies: { ...rootCookies('u2'), healty_account_rt_u1: 'rt-acc-u1' },
    upstream: [tokenReply('u1'), { status: 200, json: { account_label: 'Kantor' } }],
  },
  {
    name: 'label PUT upstream !ok', route: 'auth/account-label', method: 'PUT', path: '/api/auth/account-label',
    body: { userId: 'u1', accountLabel: 'Kantor' }, cookies: rootCookies('u1'), upstream: [{ status: 422, json: { detail: 'Label ditolak.' } }],
  },
  {
    name: 'label PUT upstream label bukan string', route: 'auth/account-label', method: 'PUT', path: '/api/auth/account-label',
    body: { userId: 'u1', accountLabel: 'Kantor' }, cookies: rootCookies('u1'), upstream: [{ status: 200, json: {} }],
  },
  // login
  {
    name: 'login sukses', route: 'auth/login', method: 'POST', path: '/api/auth/login',
    body: { email: ' pasien@contoh.id ', password: 'rahasia123' }, cookies: { healty_account_rt_old: 'rt-old', other: 'x' },
    upstream: [tokenReply('u1')],
  },
  {
    name: 'login kredensial salah', route: 'auth/login', method: 'POST', path: '/api/auth/login',
    body: { email: 'pasien@contoh.id', password: 'salah' }, upstream: [{ status: 400, json: { error_description: 'Invalid login credentials' } }],
  },
  { name: 'login CSRF ditolak', route: 'auth/login', method: 'POST', path: '/api/auth/login', csrf: false, body: { email: 'a@b.id', password: 'x' } },
  // signup
  {
    name: 'signup sukses dengan sesi', route: 'auth/signup', method: 'POST', path: '/api/auth/signup',
    body: { email: 'baru@contoh.id', password: 'rahasia123' }, cookies: { healty_account_rt_old: 'rt-old' },
    upstream: [{ status: 200, json: { access_token: token('u3'), refresh_token: 'rt-u3', expires_in: 3600 } }],
  },
  {
    name: 'signup perlu konfirmasi email', route: 'auth/signup', method: 'POST', path: '/api/auth/signup',
    body: { email: 'baru@contoh.id', password: 'rahasia123' }, upstream: [{ status: 200, json: { id: 'u3' } }],
  },
  {
    name: 'signup email sudah terdaftar', route: 'auth/signup', method: 'POST', path: '/api/auth/signup',
    body: { email: 'lama@contoh.id', password: 'rahasia123' }, upstream: [{ status: 422, json: { error_code: 'user_already_exists', msg: 'User already registered' } }],
  },
  // logout
  {
    name: 'logout satu akun', route: 'auth/logout', method: 'POST', path: '/api/auth/logout',
    body: { userId: ' u1 ' }, cookies: { ...rootCookies('u1'), healty_account_rt_u1: 'rt-acc-u1' },
  },
  {
    name: 'logout semua akun', route: 'auth/logout', method: 'POST', path: '/api/auth/logout',
    body: { allAccounts: true }, cookies: { ...rootCookies('u1'), healty_account_rt_u1: 'rt-acc-u1', healty_account_rt_u2: 'rt-acc-u2' },
  },
  { name: 'logout CSRF ditolak', route: 'auth/logout', method: 'POST', path: '/api/auth/logout', csrf: false, body: {}, cookies: rootCookies('u1') },
  // switch-account
  {
    name: 'switch-account sukses', route: 'auth/switch-account', method: 'POST', path: '/api/auth/switch-account',
    body: { userId: 'u2' }, cookies: { ...rootCookies('u1'), healty_account_rt_u2: 'rt-acc-u2' }, upstream: [tokenReply('u2')],
  },
  {
    name: 'switch-account refresh token OAuth', route: 'auth/switch-account', method: 'POST', path: '/api/auth/switch-account',
    body: { refreshToken: 'rt-oauth' }, upstream: [tokenReply('u4')],
  },
  {
    name: 'switch-account sesi akun belum tersimpan', route: 'auth/switch-account', method: 'POST', path: '/api/auth/switch-account',
    body: { userId: 'u2' }, cookies: rootCookies('u1'),
  },
  {
    name: 'switch-account identitas tidak cocok', route: 'auth/switch-account', method: 'POST', path: '/api/auth/switch-account',
    body: { userId: 'u2' }, cookies: { healty_account_rt_u2: 'rt-acc-u2' }, upstream: [tokenReply('u5')],
  },
  {
    name: 'switch-account hapus akun', route: 'auth/switch-account', method: 'POST', path: '/api/auth/switch-account',
    body: { removeUserId: 'u2' }, cookies: { healty_account_rt_u2: 'rt-acc-u2' },
  },
  {
    name: 'switch-account userId tidak valid', route: 'auth/switch-account', method: 'POST', path: '/api/auth/switch-account',
    body: { userId: 'a b' },
  },
  // session
  { name: 'session aktif', route: 'auth/session', method: 'GET', path: '/api/auth/session', cookies: rootCookies('u1') },
  { name: 'session tanpa cookie', route: 'auth/session', method: 'GET', path: '/api/auth/session' },
  {
    name: 'session refresh berhasil', route: 'auth/session', method: 'GET', path: '/api/auth/session',
    cookies: { ...rootCookies('u1', STALE_EXP), healty_account_rt_u1: 'rt-acc-u1' }, upstream: [tokenReply('u1')],
  },
  {
    name: 'session refresh ditolak', route: 'auth/session', method: 'GET', path: '/api/auth/session',
    cookies: rootCookies('u1', STALE_EXP), upstream: [{ status: 401, json: {} }],
  },
  {
    name: 'session layanan login tidak tersedia', route: 'auth/session', method: 'GET', path: '/api/auth/session',
    cookies: rootCookies('u1', STALE_EXP), upstream: [{ status: 503, json: {} }],
  },
  // callback
  {
    name: 'callback sukses', route: 'auth/callback', method: 'GET', path: '/api/auth/callback?code=abc&next=%2Fapp%2Fchat',
    cookies: { 'sb-code-verifier': 'verifier-1' }, upstream: [tokenReply('u6')],
  },
  {
    name: 'callback pertukaran kode gagal', route: 'auth/callback', method: 'GET', path: '/api/auth/callback?code=abc&next=https%3A%2F%2Fevil.test',
    upstream: [{ status: 400, json: { error_description: 'invalid flow state' } }],
  },
  { name: 'callback galat OAuth', route: 'auth/callback', method: 'GET', path: '/api/auth/callback?error=access_denied&error_description=Batal+login' },
  // recover
  { name: 'recover sukses', route: 'auth/recover', method: 'POST', path: '/api/auth/recover', body: { email: 'a@b.id' }, upstream: [{ status: 200, json: {} }] },
  { name: 'recover gagal', route: 'auth/recover', method: 'POST', path: '/api/auth/recover', body: { email: 'a@b.id' }, upstream: [{ status: 500, json: {} }] },
  // account/delete
  {
    name: 'account delete sukses', route: 'account/delete', method: 'DELETE', path: '/api/account/delete',
    cookies: rootCookies('u1'), upstream: [{ status: 200, json: { deleted: true } }],
  },
  {
    name: 'account delete dengan refresh sesi', route: 'account/delete', method: 'DELETE', path: '/api/account/delete',
    cookies: rootCookies('u1', STALE_EXP), upstream: [tokenReply('u1'), { status: 204, text: '' }],
  },
  { name: 'account delete CSRF ditolak', route: 'account/delete', method: 'DELETE', path: '/api/account/delete', csrf: false, cookies: rootCookies('u1') },
];

const RECORDED_HEADERS = ['authorization', 'apikey', 'content-type', 'accept', 'x-healty-csrf'];

async function readBody(body: unknown): Promise<string | null> {
  if (body === undefined || body === null) return null;
  if (typeof body === 'string') return body;
  return new Response(body as BodyInit).text();
}

function replyToResponse(reply: UpstreamReply): Response {
  if ('throws' in reply) throw new TypeError(reply.throws);
  if ('json' in reply) {
    return new Response(JSON.stringify(reply.json), { status: reply.status, headers: { 'content-type': 'application/json' } });
  }
  const headers: Record<string, string> = reply.contentType ? { 'content-type': reply.contentType } : {};
  const init = { status: reply.status, headers };
  return new Response(reply.status === 204 ? null : reply.text, init);
}

function makeFetch(queue: UpstreamReply[], log: unknown[]): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    const recorded: Record<string, string> = {};
    for (const name of RECORDED_HEADERS) {
      const value = headers.get(name);
      if (value !== null) recorded[name] = value;
    }
    log.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: recorded,
      body: await readBody(init?.body),
      redirect: init?.redirect ?? null,
    });
    const reply = queue.shift();
    if (!reply) throw new Error(`fetch tak terduga: ${String(input)}`);
    return replyToResponse(reply);
  }) as typeof fetch;
}

function buildRequest(scenario: Scenario): Request {
  const headers = new Headers({ host: 'app.test', accept: 'application/json' });
  if (scenario.method !== 'GET' && scenario.csrf !== false) {
    headers.set('x-healty-csrf', '1');
    headers.set('origin', 'https://app.test');
  }
  let body: string | undefined;
  if (scenario.body !== undefined) {
    headers.set('content-type', 'application/json');
    body = JSON.stringify(scenario.body);
    headers.set('content-length', String(body.length));
  }
  return new Request(`https://app.test${scenario.path}`, { method: scenario.method, headers, body });
}

async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') return null;
  try {
    return JSON.parse(text);
  } catch {
    return { text };
  }
}

type Handler = (request: Request) => Promise<Response>;
type RouteModule = Partial<Record<Scenario['method'], Handler>>;

export async function loadRoutes(): Promise<Record<string, RouteModule>> {
  return {
    'auth/account-label': await import('@/app/api/auth/account-label/route'),
    'auth/login': await import('@/app/api/auth/login/route'),
    'auth/signup': await import('@/app/api/auth/signup/route'),
    'auth/logout': await import('@/app/api/auth/logout/route'),
    'auth/switch-account': await import('@/app/api/auth/switch-account/route'),
    'auth/session': await import('@/app/api/auth/session/route'),
    'auth/callback': await import('@/app/api/auth/callback/route'),
    'auth/recover': await import('@/app/api/auth/recover/route'),
    'account/delete': await import('@/app/api/account/delete/route'),
  } as Record<string, RouteModule>;
}

export async function runScenario(routes: Record<string, RouteModule>, scenario: Scenario) {
  const jar = new RecordingJar(scenario.cookies ?? {});
  activeJar = jar;
  const upstream: unknown[] = [];
  const queue = [...(scenario.upstream ?? [])];
  const realFetch = globalThis.fetch;
  globalThis.fetch = makeFetch(queue, upstream);
  try {
    const handler = routes[scenario.route]?.[scenario.method];
    if (!handler) throw new Error(`handler ${scenario.method} ${scenario.route} tidak ada`);
    const response = await handler(buildRequest(scenario));
    return {
      status: response.status,
      headers: {
        location: response.headers.get('location'),
        contentType: response.headers.get('content-type'),
        cacheControl: response.headers.get('cache-control'),
      },
      setCookie: [...response.headers.getSetCookie()].sort(),
      body: await readResponseBody(response),
      jar: jar.calls,
      upstream,
      unusedUpstream: queue.length,
    };
  } finally {
    globalThis.fetch = realFetch;
    activeJar = null;
  }
}
