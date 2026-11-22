# HEALTY Web — Plan 1: Fondasi + Core (Jaringan, BFF, Auth Email/Sandi)

> **Untuk agen pelaksana:** WAJIB gunakan sub-skill `superpowers:subagent-driven-development` (disarankan) atau `superpowers:executing-plans` untuk menjalankan rencana ini tugas demi tugas. Langkah memakai checkbox (`- [ ]`) untuk pelacakan.

**Tujuan:** Membangun proyek `web/` (Next.js) yang berdiri sendiri: struktur Clean Architecture + Ponytail, token desain yang dibangkitkan otomatis dari mobile, lapisan jaringan + BFF proxy ke backend Hugging Face, dan autentikasi email + kata sandi dengan sesi cookie `httpOnly` — semuanya teruji, **tanpa UI fitur** (UI dikerjakan di plan berikutnya).

**Arsitektur:** Lapisan `domain` (TS murni: entity, interface repository, use case gemuk) ← `data` (Supabase REST, cookie sesi) ← dipakai oleh `app/api/*` (route handler tipis). Browser hanya memanggil origin sendiri (`/api/healty/*`, `/api/auth/*`); server Next menyisipkan token dan meneruskan ke HF. Aturan arsitektur ditegakkan oleh skrip `check-architecture`.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript strict, Tailwind v4, Vitest. Runtime dependency dibatasi: `next`, `react`, `react-dom` (+`leaflet` di plan peta).

**Spec:** `docs/superpowers/specs/2026-11-22-nextjs-web-master-plan.md` (Fase 1 & 2). Fase 0 (inventaris & tangkapan referensi) dikerjakan terpisah **sebelum Plan 2 (UI Kit)**; tidak ada tugas di plan ini yang bergantung padanya.

## Global Constraints

- Direktori kerja: `web/` di root repo `/home/rafasmart/Projects/personal/PROJECTS/HEALTY`.
- UI & pesan error **Bahasa Indonesia saja**; pesan error identik dengan mobile (`api_client.dart`, `supabase_auth_repository.dart`).
- Backend default: `https://rafa-smart-ai-healty-backend.hf.space/api/v1`. Supabase default = nilai di `supabase_auth_repository.dart` (kunci *publishable*, memang publik).
- **Google Sign-In ditunda** — tidak ada kode OAuth/Google di plan ini.
- `domain` dilarang mengimpor `react`, `next`, `@/data`, `@/presentation`, `@/app`, atau memanggil `fetch`. `presentation` dilarang memanggil `fetch`.
- Route handler / fungsi route < 40 baris; logika bisnis hanya di use case.
- Dependensi runtime hanya: `next`, `react`, `react-dom`, `leaflet`. Dilarang axios, zod, lodash, uuid, date-fns, swr/react-query, zustand/redux.
- Body/headers/isi data medis **tidak boleh dicatat ke log**.
- Semua perintah npm dijalankan di `web/`. Jangan commit `.env`/`.env.local`.

## Peta File

```
web/
├── package.json  tsconfig.json  next.config.ts  vitest.config.ts  eslint.config.mjs  postcss.config.mjs
├── .gitignore  .env.example  README.md
├── scripts/
│   ├── check-architecture.mjs          # aturan dependensi antar-lapisan + allow-list paket
│   └── sync-design-tokens.mjs          # app_colors.dart -> src/core/theme/tokens.css
├── src/
│   ├── app/
│   │   ├── layout.tsx  globals.css  page.tsx  fonts/*.ttf
│   │   └── api/
│   │       ├── _lib/{context.ts,http.ts,session.ts,proxy.ts}
│   │       ├── healty/[...path]/route.ts
│   │       └── auth/{login,signup,recover,logout,session}/route.ts
│   ├── core/
│   │   ├── config/env.ts
│   │   ├── network/{url-security-policy.ts,errors.ts,api-endpoints.ts,http-client.ts,upstream.ts}
│   │   ├── security/csrf.ts
│   │   └── theme/tokens.css            # DIHASILKAN
│   ├── domain/
│   │   ├── entities/{auth-session.ts,email.ts}
│   │   ├── errors/auth-errors.ts
│   │   ├── repositories/auth-repository.ts
│   │   └── usecases/{sign-in-patient.ts,sign-up-patient.ts,request-password-recovery.ts,resolve-session.ts}
│   └── data/auth/{supabase-auth-repository.ts,session-cookies.ts,next-cookie-store.ts}
└── tests/unit/*.test.ts
```

---

### Task 1: Scaffold `web/` & tooling

**Files:**
- Create: `web/package.json`, `web/tsconfig.json`, `web/next.config.ts`, `web/vitest.config.ts`, `web/eslint.config.mjs`, `web/postcss.config.mjs`, `web/.gitignore`, `web/.env.example`, `web/tests/unit/sanity.test.ts`

**Interfaces:**
- Produces: skrip npm `dev, build, start, lint, typecheck, test, tokens:sync, tokens:check, arch:check, verify`; alias import `@/*` → `src/*`.

- [ ] **Step 1: Tulis `web/package.json`** (dependensi dipasang lewat perintah di Step 3, bukan ditulis tangan)

```json
{
  "name": "healty-web",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "tokens:sync": "node scripts/sync-design-tokens.mjs",
    "tokens:check": "node scripts/sync-design-tokens.mjs --check",
    "arch:check": "node scripts/check-architecture.mjs",
    "verify": "npm run tokens:check && npm run arch:check && npm run lint && npm run typecheck && npm test"
  }
}
```

- [ ] **Step 2: Tulis berkas konfigurasi**

`web/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "checkJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```
> Next.js dapat menyesuaikan `tsconfig.json` (mis. `jsx`) saat build pertama — terima perubahannya.

`web/next.config.ts`:
```ts
import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=(self)' },
];

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }];
  },
};

export default config;
```

`web/vitest.config.ts`:
```ts
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
```

`web/eslint.config.mjs`:
```js
import coreWebVitals from 'eslint-config-next/core-web-vitals';

export default [...coreWebVitals, { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts'] }];
```
> Jika impor `eslint-config-next/core-web-vitals` gagal, buka `node_modules/eslint-config-next/package.json` → bidang `exports`, lalu pakai entri flat-config yang tersedia.

`web/postcss.config.mjs`:
```js
export default { plugins: { '@tailwindcss/postcss': {} } };
```

`web/.gitignore`:
```
node_modules
.next
out
*.tsbuildinfo
next-env.d.ts
.env.local
test-results
playwright-report
```

`web/.env.example`:
```
# Backend Hugging Face (tanpa domain sendiri)
HEALTY_API_URL=https://rafa-smart-ai-healty-backend.hf.space/api/v1
SUPABASE_URL=https://ygmrbyoebraipdptwloi.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_qbXeAeAUbxwguXPVL8xJ6g_HqibAAPo
# Kosongkan bila belum ada. Dipakai tombol "Unduh APK" di landing.
APK_URL=
# Default: true saat production. Isi false bila menjalankan production di http://localhost (Docker lokal).
COOKIE_SECURE=
```

`web/tests/unit/sanity.test.ts`:
```ts
import { expect, it } from 'vitest';

it('toolchain test berjalan', () => {
  expect(1 + 1).toBe(2);
});
```

- [ ] **Step 3: Pasang dependensi**

Run:
```bash
cd web
npm install next@latest react@latest react-dom@latest
npm install -D typescript @types/node @types/react @types/react-dom tailwindcss @tailwindcss/postcss eslint eslint-config-next vitest
```
Expected: sukses tanpa error. `dependencies` di `package.json` hanya berisi `next`, `react`, `react-dom`.

- [ ] **Step 4: Jalankan tes sanity**

Run: `cd web && npm test`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add web
git commit -m "chore(web): scaffold Next.js project with TS strict, Vitest, ESLint, Tailwind v4"
```

---

### Task 2: Penjaga arsitektur (`check-architecture`)

**Files:**
- Create: `web/scripts/check-architecture.mjs`
- Test: `web/tests/unit/check-architecture.test.ts`

**Interfaces:**
- Produces: `findViolations(files: {path: string; content: string}[], pkg?: {dependencies?: Record<string,string>}): string[]` dan `RUNTIME_ALLOWLIST: string[]`. `path` relatif terhadap `web/` dengan pemisah `/` (mis. `src/domain/usecases/a.ts`).

- [ ] **Step 1: Tulis tes yang gagal**

`web/tests/unit/check-architecture.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { findViolations } from '../../scripts/check-architecture.mjs';

const file = (path: string, content: string) => ({ path, content });

describe('check-architecture', () => {
  it('menerima domain yang hanya mengimpor domain', () => {
    const files = [file('src/domain/usecases/a.ts', "import { B } from '../entities/b';")];
    expect(findViolations(files, { dependencies: {} })).toEqual([]);
  });

  it('menolak domain yang mengimpor react atau next', () => {
    const files = [
      file('src/domain/entities/a.ts', "import { useState } from 'react';"),
      file('src/domain/entities/b.ts', "import { cookies } from 'next/headers';"),
    ];
    expect(findViolations(files, {})).toHaveLength(2);
  });

  it('menolak domain yang mengimpor data/presentation/app lewat alias', () => {
    const files = [
      file('src/domain/usecases/a.ts', "import { x } from '@/data/auth/x';"),
      file('src/domain/usecases/b.ts', "import { y } from '@/presentation/y';"),
      file('src/domain/usecases/c.ts', "import { z } from '@/app/z';"),
    ];
    expect(findViolations(files, {})).toHaveLength(3);
  });

  it('menolak impor relatif domain yang keluar dari domain', () => {
    const files = [file('src/domain/usecases/a.ts', "import { x } from '../../data/auth/x';")];
    expect(findViolations(files, {})).toHaveLength(1);
  });

  it('menolak fetch langsung di domain dan presentation', () => {
    const files = [
      file('src/domain/usecases/a.ts', 'await fetch(url);'),
      file('src/presentation/components/b.tsx', 'const r = await fetch(url);'),
    ];
    expect(findViolations(files, {})).toHaveLength(2);
  });

  it('menolak data yang mengimpor presentation atau app', () => {
    const files = [
      file('src/data/repositories/a.ts', "import { C } from '@/presentation/c';"),
      file('src/data/repositories/b.ts', "import { D } from '@/app/d';"),
    ];
    expect(findViolations(files, {})).toHaveLength(2);
  });

  it('menolak dependensi runtime di luar allow-list Ponytail', () => {
    const pkg = { dependencies: { next: '1', react: '1', axios: '1' } };
    const result = findViolations([], pkg);
    expect(result).toHaveLength(1);
    expect(result[0]).toContain('axios');
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `cd web && npx vitest run tests/unit/check-architecture.test.ts`
Expected: FAIL (modul `check-architecture.mjs` belum ada).

- [ ] **Step 3: Implementasi minimal**

`web/scripts/check-architecture.mjs`:
```js
// Menegakkan arah dependensi Clean Architecture + batas paket Ponytail.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RUNTIME_ALLOWLIST = ['next', 'react', 'react-dom', 'leaflet'];

const IMPORT_RE = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;
const FETCH_RE = /\bfetch\s*\(/;

function layerOf(path) {
  const match = /^src\/(domain|data|presentation|core|app)\//.exec(path);
  return match ? match[1] : null;
}

export function findViolations(files, pkg) {
  const out = [];
  for (const { path, content } of files) {
    const layer = layerOf(path);
    if (!layer) continue;
    for (const match of content.matchAll(IMPORT_RE)) {
      const spec = match[1];
      if (layer === 'domain') {
        if (/^(react|next)(\/|$)/.test(spec) || /^@\/(data|presentation|app)(\/|$)/.test(spec)) {
          out.push(`${path}: domain tidak boleh mengimpor "${spec}"`);
        } else if (spec.startsWith('.')) {
          const resolved = posix.normalize(posix.join(posix.dirname(path), spec));
          if (!resolved.startsWith('src/domain/')) {
            out.push(`${path}: domain tidak boleh mengimpor di luar domain ("${spec}")`);
          }
        }
      }
      if (layer === 'data' && /^@\/(presentation|app)(\/|$)/.test(spec)) {
        out.push(`${path}: data tidak boleh mengimpor "${spec}"`);
      }
    }
    if ((layer === 'domain' || layer === 'presentation') && FETCH_RE.test(content)) {
      out.push(`${path}: ${layer} tidak boleh memanggil fetch langsung`);
    }
  }
  for (const dep of Object.keys(pkg?.dependencies ?? {})) {
    if (!RUNTIME_ALLOWLIST.includes(dep)) {
      out.push(`package.json: dependensi runtime "${dep}" tidak ada di allow-list Ponytail`);
    }
  }
  return out;
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(name)) acc.push(full);
  }
  return acc;
}

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const files = walk(join(root, 'src')).map((full) => ({
    path: relative(root, full).split('\\').join('/'),
    content: readFileSync(full, 'utf8'),
  }));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const violations = findViolations(files, pkg);
  if (violations.length > 0) {
    console.error(violations.join('\n'));
    return 1;
  }
  console.log(`Arsitektur OK (${files.length} berkas diperiksa).`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `cd web && npx vitest run tests/unit/check-architecture.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add web/scripts/check-architecture.mjs web/tests/unit/check-architecture.test.ts
git commit -m "feat(web): add architecture guard enforcing clean-architecture imports and ponytail dependency allow-list"
```

---

### Task 3: Generator token desain dari mobile

**Files:**
- Create: `web/scripts/sync-design-tokens.mjs`, `web/src/core/theme/tokens.css` (dihasilkan)
- Test: `web/tests/unit/tokens.test.ts`

**Interfaces:**
- Produces: `toKebab(name)`, `parseDartColors(source): Map<string,string>`, `buildTokensCss(source): string`, `DART_SOURCE`, `CSS_TARGET`. Kelas Tailwind hasil: mis. `bg-canvas-bg`, `text-text-main`, `bg-navy-900`, `text-triage-red`; variabel `--gradient-canvas`, `--gradient-canvas-backdrop`.

- [ ] **Step 1: Tulis tes yang gagal**

`web/tests/unit/tokens.test.ts`:
```ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CSS_TARGET,
  DART_SOURCE,
  buildTokensCss,
  parseDartColors,
  toKebab,
} from '../../scripts/sync-design-tokens.mjs';

const SAMPLE = `
  static const Color canvasBg = Color(0xFFE8EFF4);
  static const Color navy950 = Color(0xFF061D2B);
  static const Color overlay = Color(0x80112233);
  static const Color rose500 = triageRed;
  static const Color triageRed = Color(0xFFB42335); // merah
`;

describe('design tokens', () => {
  it('mengubah nama camelCase/angka menjadi kebab-case', () => {
    expect(toKebab('navy950')).toBe('navy-950');
    expect(toKebab('canvasGradStart')).toBe('canvas-grad-start');
    expect(toKebab('bpomBebas')).toBe('bpom-bebas');
    expect(toKebab('textMain')).toBe('text-main');
  });

  it('mem-parsing literal warna (ARGB -> hex) dan alias', () => {
    expect([...parseDartColors(SAMPLE)]).toEqual([
      ['canvasBg', '#e8eff4'],
      ['navy950', '#061d2b'],
      ['overlay', '#11223380'],
      ['triageRed', '#b42335'],
      ['rose500', '#b42335'],
    ]);
  });

  it('membangun CSS @theme static dengan variabel warna', () => {
    const css = buildTokensCss(SAMPLE);
    expect(css).toContain('@theme static {');
    expect(css).toContain('--color-navy-950: #061d2b;');
    expect(css).toContain('--gradient-canvas:');
  });

  it('tokens.css selalu sinkron dengan app_colors.dart', () => {
    const expected = buildTokensCss(readFileSync(DART_SOURCE, 'utf8'));
    expect(readFileSync(CSS_TARGET, 'utf8')).toBe(expected);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `cd web && npx vitest run tests/unit/tokens.test.ts`
Expected: FAIL (modul belum ada).

- [ ] **Step 3: Implementasi**

`web/scripts/sync-design-tokens.mjs`:
```js
// Satu sumber token: membangkitkan CSS dari mobile/lib/core/theme/app_colors.dart.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DART_SOURCE = resolve(HERE, '../../mobile/lib/core/theme/app_colors.dart');
export const CSS_TARGET = resolve(HERE, '../src/core/theme/tokens.css');

export function toKebab(name) {
  return name
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/([a-zA-Z])(\d)/g, '$1-$2')
    .toLowerCase();
}

function argbToCss(hex8) {
  const alpha = hex8.slice(0, 2).toLowerCase();
  const rgb = hex8.slice(2).toLowerCase();
  return `#${rgb}${alpha === 'ff' ? '' : alpha}`;
}

export function parseDartColors(source) {
  const colors = new Map();
  for (const m of source.matchAll(/static const Color (\w+) = Color\(0x([0-9A-Fa-f]{8})\);/g)) {
    colors.set(m[1], argbToCss(m[2]));
  }
  for (const m of source.matchAll(/static const Color (\w+) = (\w+);/g)) {
    const target = colors.get(m[2]);
    if (target !== undefined && !colors.has(m[1])) colors.set(m[1], target);
  }
  return colors;
}

export function buildTokensCss(source) {
  const lines = [...parseDartColors(source)].map(
    ([name, value]) => `  --color-${toKebab(name)}: ${value};`,
  );
  return [
    '/* GENERATED by scripts/sync-design-tokens.mjs from mobile/lib/core/theme/app_colors.dart. DO NOT EDIT. */',
    '@theme static {',
    ...lines,
    '}',
    '',
    ':root {',
    '  /* AppColors.canvasGradient (atas -> bawah) */',
    '  --gradient-canvas: linear-gradient(to bottom, var(--color-canvas-grad-start), var(--color-canvas-grad-start), var(--color-canvas-grad-end));',
    '  /* AppDecorations.canvasBackdrop (atas -> bawah) */',
    '  --gradient-canvas-backdrop: linear-gradient(to bottom, var(--color-canvas-grad-start), var(--color-canvas-grad-end));',
    '}',
    '',
  ].join('\n');
}

function main(argv) {
  const css = buildTokensCss(readFileSync(DART_SOURCE, 'utf8'));
  if (argv.includes('--check')) {
    const current = existsSync(CSS_TARGET) ? readFileSync(CSS_TARGET, 'utf8') : '';
    if (current !== css) {
      console.error('tokens.css tidak sinkron dengan app_colors.dart. Jalankan: npm run tokens:sync');
      return 1;
    }
    console.log('tokens.css sinkron.');
    return 0;
  }
  mkdirSync(dirname(CSS_TARGET), { recursive: true });
  writeFileSync(CSS_TARGET, css);
  console.log(`Ditulis: ${CSS_TARGET}`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
```

- [ ] **Step 4: Bangkitkan `tokens.css`, lalu jalankan tes**

Run:
```bash
cd web && npm run tokens:sync && npx vitest run tests/unit/tokens.test.ts
```
Expected: `tokens.css` terbuat berisi `--color-navy-950: #061d2b;` dst.; semua 4 tes PASS.

- [ ] **Step 5: Commit**

```bash
git add web/scripts/sync-design-tokens.mjs web/src/core/theme/tokens.css web/tests/unit/tokens.test.ts
git commit -m "feat(web): generate design tokens from mobile app_colors.dart with sync test"
```

---

### Task 4: Font, `globals.css`, layout, halaman placeholder

**Files:**
- Create: `web/src/app/layout.tsx`, `web/src/app/globals.css`, `web/src/app/page.tsx`, `web/src/app/fonts/*.ttf`, `web/public/licenses/*`

**Interfaces:**
- Consumes: `tokens.css` (Task 3).
- Produces: variabel CSS font `--font-outfit`, `--font-healty-sans`; kelas `font-sans` (Outfit); kanvas gradient sebagai latar `body`.

- [ ] **Step 1: Salin font & lisensi dari mobile**

Run (dari root repo):
```bash
mkdir -p web/src/app/fonts web/public/licenses
cp mobile/assets/fonts/outfit/Outfit-Regular.ttf mobile/assets/fonts/outfit/Outfit-Bold.ttf web/src/app/fonts/
cp mobile/assets/fonts/fira_sans/FiraSans-Book.ttf mobile/assets/fonts/fira_sans/FiraSans-Medium.ttf \
   mobile/assets/fonts/fira_sans/FiraSans-SemiBold.ttf mobile/assets/fonts/fira_sans/FiraSans-Bold.ttf \
   mobile/assets/fonts/fira_sans/FiraSans-ExtraBold.ttf web/src/app/fonts/
cp mobile/assets/fonts/outfit/Outfit-OFL.txt web/public/licenses/Outfit-OFL.txt
cp mobile/assets/fonts/fira_sans/OFL.txt web/public/licenses/FiraSans-OFL.txt
```
Expected: 7 berkas `.ttf` di `web/src/app/fonts/`.

- [ ] **Step 2: Tulis `globals.css`**

`web/src/app/globals.css`:
```css
@import "tailwindcss";
@import "../core/theme/tokens.css";

@theme inline {
  --font-sans: var(--font-outfit), system-ui, sans-serif;
  --font-healty: var(--font-healty-sans), system-ui, sans-serif;
}

html {
  background: var(--color-canvas-bg);
}

body {
  min-height: 100dvh;
  background: var(--gradient-canvas);
  color: var(--color-text-body);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
}
```

- [ ] **Step 3: Tulis `layout.tsx` dan `page.tsx`**

`web/src/app/layout.tsx`:
```tsx
import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const outfit = localFont({
  src: [
    { path: './fonts/Outfit-Regular.ttf', weight: '400', style: 'normal' },
    { path: './fonts/Outfit-Bold.ttf', weight: '700', style: 'normal' },
  ],
  variable: '--font-outfit',
  display: 'swap',
});

const healtySans = localFont({
  src: [
    { path: './fonts/FiraSans-Book.ttf', weight: '400', style: 'normal' },
    { path: './fonts/FiraSans-Medium.ttf', weight: '500', style: 'normal' },
    { path: './fonts/FiraSans-SemiBold.ttf', weight: '600', style: 'normal' },
    { path: './fonts/FiraSans-Bold.ttf', weight: '700', style: 'normal' },
    { path: './fonts/FiraSans-ExtraBold.ttf', weight: '800', style: 'normal' },
  ],
  variable: '--font-healty-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'HEALTY — Asisten Kesehatan Pintar',
  description: 'Triase klinis, pemindaian laboratorium, kulit, dan luka, radar faskes, serta catatan RME dalam satu aplikasi.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${outfit.variable} ${healtySans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

`web/src/app/page.tsx`:
```tsx
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-xs font-bold tracking-widest text-sky-600">HEALTY WEB</p>
      <h1 className="text-3xl font-bold text-text-main">Fondasi siap</h1>
      <p className="text-text-body">Antarmuka akan dibangun pada rencana berikutnya.</p>
    </main>
  );
}
```

- [ ] **Step 4: Verifikasi build, lint, typecheck, dan arsitektur**

Run: `cd web && npm run build && npm run verify`
Expected: build sukses (route `/` statis); `verify` seluruhnya hijau (tokens sinkron, arsitektur OK, lint, typecheck, tes).

- [ ] **Step 5: Verifikasi visual cepat**

Run: `cd web && npm run dev` lalu buka `http://localhost:3000`.
Expected: latar gradient biru-muda, teks "Fondasi siap" memakai font Outfit. Hentikan server dengan Ctrl+C.

- [ ] **Step 6: Commit**

```bash
git add web/src/app web/public/licenses web/next.config.ts web/tsconfig.json
git commit -m "feat(web): add local fonts, tailwind theme tokens, root layout and placeholder page"
```

---

### Task 5: Konfigurasi env & kebijakan keamanan URL

**Files:**
- Create: `web/src/core/network/url-security-policy.ts`, `web/src/core/config/env.ts`
- Test: `web/tests/unit/url-security-policy.test.ts`, `web/tests/unit/env.test.ts`

**Interfaces:**
- Produces:
  - `isAllowedRequestUrl(url: URL, allowLocalHttp: boolean): boolean`
  - `normalizeBaseUrl(raw: string, allowLocalHttp: boolean): string | null`
  - `loadServerEnv(source?: Record<string, string | undefined>): ServerEnv` dengan `ServerEnv = { apiUrl: string; supabaseUrl: string; supabasePublishableKey: string; apkUrl: string | null; isProduction: boolean; cookieSecure: boolean }`
  - konstanta `DEFAULT_API_URL`, `DEFAULT_SUPABASE_URL`, `DEFAULT_SUPABASE_KEY`.

- [ ] **Step 1: Tulis tes yang gagal**

`web/tests/unit/url-security-policy.test.ts`:
```ts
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
```

`web/tests/unit/env.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_API_URL,
  DEFAULT_SUPABASE_KEY,
  DEFAULT_SUPABASE_URL,
  loadServerEnv,
} from '@/core/config/env';

describe('loadServerEnv', () => {
  it('memakai default HF dan Supabase bila env kosong', () => {
    const env = loadServerEnv({ NODE_ENV: 'development' });
    expect(env.apiUrl).toBe(DEFAULT_API_URL);
    expect(env.supabaseUrl).toBe(DEFAULT_SUPABASE_URL);
    expect(env.supabasePublishableKey).toBe(DEFAULT_SUPABASE_KEY);
    expect(env.apkUrl).toBeNull();
    expect(env.isProduction).toBe(false);
    expect(env.cookieSecure).toBe(false);
  });

  it('production => cookie secure kecuali COOKIE_SECURE=false', () => {
    expect(loadServerEnv({ NODE_ENV: 'production' }).cookieSecure).toBe(true);
    expect(loadServerEnv({ NODE_ENV: 'production', COOKIE_SECURE: 'false' }).cookieSecure).toBe(false);
  });

  it('membaca override dan APK_URL', () => {
    const env = loadServerEnv({
      NODE_ENV: 'production',
      HEALTY_API_URL: 'https://api.example/v1/',
      APK_URL: ' https://files.example/healty.apk ',
    });
    expect(env.apiUrl).toBe('https://api.example/v1');
    expect(env.apkUrl).toBe('https://files.example/healty.apk');
  });

  it('menolak http jarak jauh dan http localhost di production', () => {
    expect(() => loadServerEnv({ NODE_ENV: 'production', HEALTY_API_URL: 'http://api.example' })).toThrow(/HEALTY_API_URL/);
    expect(() => loadServerEnv({ NODE_ENV: 'production', HEALTY_API_URL: 'http://localhost:8000' })).toThrow(/HEALTY_API_URL/);
    expect(() => loadServerEnv({ NODE_ENV: 'production', SUPABASE_URL: 'http://x.example' })).toThrow(/SUPABASE_URL/);
  });

  it('mengizinkan http localhost saat development', () => {
    const env = loadServerEnv({ NODE_ENV: 'development', HEALTY_API_URL: 'http://localhost:8000/api/v1' });
    expect(env.apiUrl).toBe('http://localhost:8000/api/v1');
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `cd web && npx vitest run tests/unit/url-security-policy.test.ts tests/unit/env.test.ts`
Expected: FAIL (modul belum ada).

- [ ] **Step 3: Implementasi**

`web/src/core/network/url-security-policy.ts`:
```ts
// Aturan transport untuk URL yang membawa autentikasi/data medis (port url_security_policy.dart).
const LOCAL_HTTP_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function isAllowedRequestUrl(url: URL, allowLocalHttp: boolean): boolean {
  if (!url.host || url.username || url.password) return false;
  if (url.protocol === 'https:') return true;
  return allowLocalHttp && url.protocol === 'http:' && LOCAL_HTTP_HOSTS.has(url.hostname.toLowerCase());
}

export function normalizeBaseUrl(raw: string, allowLocalHttp: boolean): string | null {
  const value = raw.trim().replace(/\/+$/, '');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!isAllowedRequestUrl(url, allowLocalHttp)) return null;
  if (url.search || url.hash) return null;
  return value;
}
```

`web/src/core/config/env.ts`:
```ts
import { normalizeBaseUrl } from '@/core/network/url-security-policy';

export const DEFAULT_API_URL = 'https://rafa-smart-ai-healty-backend.hf.space/api/v1';
export const DEFAULT_SUPABASE_URL = 'https://ygmrbyoebraipdptwloi.supabase.co';
// Kunci publishable Supabase memang publik (sama dengan aplikasi mobile).
export const DEFAULT_SUPABASE_KEY = 'sb_publishable_qbXeAeAUbxwguXPVL8xJ6g_HqibAAPo';

export interface ServerEnv {
  apiUrl: string;
  supabaseUrl: string;
  supabasePublishableKey: string;
  apkUrl: string | null;
  isProduction: boolean;
  cookieSecure: boolean;
}

type EnvSource = Record<string, string | undefined>;

export function loadServerEnv(source: EnvSource = process.env): ServerEnv {
  const isProduction = source.NODE_ENV === 'production';
  const allowLocalHttp = !isProduction;
  const apiUrl = normalizeBaseUrl(source.HEALTY_API_URL?.trim() || DEFAULT_API_URL, allowLocalHttp);
  const supabaseUrl = normalizeBaseUrl(source.SUPABASE_URL?.trim() || DEFAULT_SUPABASE_URL, allowLocalHttp);
  if (!apiUrl) throw new Error('HEALTY_API_URL tidak valid atau tidak aman. Gunakan HTTPS.');
  if (!supabaseUrl) throw new Error('SUPABASE_URL tidak valid atau tidak aman. Gunakan HTTPS.');
  const apk = source.APK_URL?.trim();
  const cookieOverride = source.COOKIE_SECURE?.trim().toLowerCase();
  return {
    apiUrl,
    supabaseUrl,
    supabasePublishableKey: source.SUPABASE_PUBLISHABLE_KEY?.trim() || DEFAULT_SUPABASE_KEY,
    apkUrl: apk ? apk : null,
    isProduction,
    cookieSecure: cookieOverride ? cookieOverride !== 'false' : isProduction,
  };
}
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `cd web && npx vitest run tests/unit/url-security-policy.test.ts tests/unit/env.test.ts`
Expected: PASS (10 tests).

- [ ] **Step 5: Commit**

```bash
git add web/src/core web/tests/unit/url-security-policy.test.ts web/tests/unit/env.test.ts
git commit -m "feat(web): add url security policy and validated server env"
```

---

### Task 6: Jaringan klien — error, endpoint, `HttpClient`

**Files:**
- Create: `web/src/core/security/csrf.ts`, `web/src/core/network/errors.ts`, `web/src/core/network/api-endpoints.ts`, `web/src/core/network/http-client.ts`
- Test: `web/tests/unit/http-client.test.ts`

**Interfaces:**
- Produces:
  - `CSRF_HEADER = 'x-healty-csrf'`
  - `ApiException(message: string, statusCode?: number)`; konstanta `NETWORK_ERROR`, `TIMEOUT_ERROR`, `GENERIC_ERROR`; `messageForStatus(status): string`; `messageFromResponse(status, body): string`; `toApiException(error): ApiException`
  - `ApiEndpoints` (objek path relatif, mis. `ApiEndpoints.triageChat === '/triage/chat'`), `BFF_BASE = '/api/healty'`
  - `class HttpClient { constructor(options?: {baseUrl?: string; fetchImpl?: typeof fetch}); get<T>(path, query?, timeoutMs?); post<T>(path, body?, timeoutMs?); put<T>(path, body?, timeoutMs?); delete<T>(path, body?, timeoutMs?); postMultipart<T>(path, form: FormData, timeoutMs?) }`, `DEFAULT_TIMEOUT_MS = 25_000`, `AI_TIMEOUT_MS = 75_000`.

- [ ] **Step 1: Tulis tes yang gagal**

`web/tests/unit/http-client.test.ts`:
```ts
import { describe, expect, it, vi } from 'vitest';
import { ApiException, GENERIC_ERROR, NETWORK_ERROR, TIMEOUT_ERROR } from '@/core/network/errors';
import { HttpClient } from '@/core/network/http-client';
import { CSRF_HEADER } from '@/core/security/csrf';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function clientWith(impl: (url: string, init: RequestInit) => Promise<Response>) {
  const fetchImpl = vi.fn(impl) as unknown as typeof fetch;
  return { client: new HttpClient({ baseUrl: '/api/healty', fetchImpl }), fetchImpl: fetchImpl as unknown as ReturnType<typeof vi.fn> };
}

describe('HttpClient', () => {
  it('GET mengembalikan JSON, memakai query dan header CSRF', async () => {
    const { client, fetchImpl } = clientWith(async () => json(200, { ok: true }));
    const result = await client.get<{ ok: boolean }>('/radar/nearby', { lat: '1', lng: '2' });
    expect(result).toEqual({ ok: true });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/healty/radar/nearby?lat=1&lng=2');
    expect((init.headers as Record<string, string>)[CSRF_HEADER]).toBe('1');
    expect(init.credentials).toBe('same-origin');
  });

  it('POST mengirim JSON beserta content-type', async () => {
    const { client, fetchImpl } = clientWith(async () => json(200, {}));
    await client.post('/triage/chat', { message: 'halo' });
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"message":"halo"}');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('POST multipart mengirim FormData tanpa content-type manual', async () => {
    const { client, fetchImpl } = clientWith(async () => json(200, {}));
    const form = new FormData();
    form.set('gender', 'male');
    await client.postMultipart('/lab/upload-doc', form);
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBe(form);
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
  });

  it('204 tanpa isi menghasilkan objek kosong', async () => {
    const { client } = clientWith(async () => new Response(null, { status: 204 }));
    expect(await client.delete('/auth/me')).toEqual({});
  });

  it('401 memakai pesan sesi berakhir', async () => {
    const { client } = clientWith(async () => json(401, {}));
    await expect(client.get('/x')).rejects.toMatchObject({
      message: 'Sesi login berakhir. Silakan masuk kembali.',
      statusCode: 401,
    });
  });

  it('4xx memakai detail dari backend (string maupun objek)', async () => {
    const a = clientWith(async () => json(403, { detail: 'Anda belum memberikan persetujuan privasi.' }));
    await expect(a.client.get('/x')).rejects.toThrow('Anda belum memberikan persetujuan privasi.');
    const b = clientWith(async () => json(422, { detail: [{ msg: 'wajib' }] }));
    await expect(b.client.get('/x')).rejects.toThrow('[{"msg":"wajib"}]');
  });

  it('5xx mengabaikan detail dan memakai pesan gangguan', async () => {
    const { client } = clientWith(async () => json(500, { detail: 'stack trace rahasia' }));
    await expect(client.get('/x')).rejects.toThrow('Layanan Healty sedang mengalami gangguan. Coba lagi nanti.');
  });

  it('kegagalan jaringan, timeout, dan error lain dipetakan ke pesan Indonesia', async () => {
    const net = clientWith(async () => { throw new TypeError('fetch failed'); });
    await expect(net.client.get('/x')).rejects.toThrow(NETWORK_ERROR);
    const timeout = clientWith(async () => { throw Object.assign(new Error('t'), { name: 'TimeoutError' }); });
    await expect(timeout.client.get('/x')).rejects.toThrow(TIMEOUT_ERROR);
    const other = clientWith(async () => { throw new Error('aneh'); });
    await expect(other.client.get('/x')).rejects.toThrow(GENERIC_ERROR);
  });

  it('respons 200 dengan JSON rusak menjadi ApiException generik', async () => {
    const { client } = clientWith(async () => new Response('{bukan json', { status: 200 }));
    await expect(client.get('/x')).rejects.toBeInstanceOf(ApiException);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `cd web && npx vitest run tests/unit/http-client.test.ts`
Expected: FAIL (modul belum ada).

- [ ] **Step 3: Implementasi**

`web/src/core/security/csrf.ts` (dilengkapi di Task 7; sekarang hanya konstanta):
```ts
export const CSRF_HEADER = 'x-healty-csrf';
```

`web/src/core/network/errors.ts`:
```ts
// Pesan error identik dengan mobile (api_client.dart).
export const NETWORK_ERROR =
  'Tidak dapat terhubung ke layanan Healty. Periksa koneksi internet lalu coba lagi.';
export const TIMEOUT_ERROR =
  'Layanan Healty belum merespons. Periksa koneksi internet lalu coba lagi.';
export const GENERIC_ERROR = 'Permintaan belum dapat diproses. Periksa koneksi lalu coba lagi.';

export class ApiException extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'ApiException';
  }
}

export function messageForStatus(status: number): string {
  if (status === 401) return 'Sesi login berakhir. Silakan masuk kembali.';
  if (status === 403) return 'Anda tidak memiliki akses untuk data ini.';
  if (status === 404) return 'Layanan yang diminta belum tersedia. Coba lagi nanti.';
  if (status >= 500) return 'Layanan Healty sedang mengalami gangguan. Coba lagi nanti.';
  return 'Permintaan belum dapat diproses. Periksa data lalu coba lagi.';
}

export function messageFromResponse(status: number, body: unknown): string {
  if (status < 500 && body !== null && typeof body === 'object' && 'detail' in body) {
    const detail = (body as { detail: unknown }).detail;
    return typeof detail === 'string' ? detail : JSON.stringify(detail);
  }
  return messageForStatus(status);
}

export function toApiException(error: unknown): ApiException {
  if (error instanceof ApiException) return error;
  const name = error instanceof Error ? error.name : '';
  if (name === 'TimeoutError' || name === 'AbortError') return new ApiException(TIMEOUT_ERROR);
  if (error instanceof TypeError) return new ApiException(NETWORK_ERROR);
  return new ApiException(GENERIC_ERROR);
}
```

`web/src/core/network/api-endpoints.ts`:
```ts
// Cermin api_endpoints.dart. Path relatif terhadap BFF_BASE.
export const BFF_BASE = '/api/healty';

export const ApiEndpoints = {
  health: '/health',
  triageEvaluate: '/triage/evaluate',
  triageChat: '/triage/chat',
  labScanText: '/lab/scan-text',
  labUploadDocument: '/lab/upload-doc',
  skinAnalyze: '/skin/analyze',
  woundAnalyze: '/wound/analyze',
  radarNearby: '/radar/nearby',
  radarGeocode: '/radar/geocode',
  pharmacySearch: '/pharmacy/search',
  soapPreview: '/soap/preview',
  soapExport: '/soap/export',
  reminderSync: '/reminders/sync',
  deleteMyAccount: '/auth/me',
  patientConsent: '/privacy/consent',
  withdrawPatientConsent: '/privacy/consent/withdraw',
} as const;
```

`web/src/core/network/http-client.ts`:
```ts
import { CSRF_HEADER } from '@/core/security/csrf';
import { BFF_BASE } from './api-endpoints';
import { ApiException, GENERIC_ERROR, messageFromResponse, toApiException } from './errors';

export const DEFAULT_TIMEOUT_MS = 25_000;
export const AI_TIMEOUT_MS = 75_000;

export interface HttpClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

interface SendOptions {
  query?: Record<string, string>;
  json?: unknown;
  form?: FormData;
  timeoutMs: number;
}

export class HttpClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: HttpClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BFF_BASE;
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  }

  get<T>(path: string, query?: Record<string, string>, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
    return this.send<T>('GET', path, { query, timeoutMs });
  }

  post<T>(path: string, body?: unknown, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
    return this.send<T>('POST', path, { json: body, timeoutMs });
  }

  put<T>(path: string, body?: unknown, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
    return this.send<T>('PUT', path, { json: body, timeoutMs });
  }

  delete<T>(path: string, body?: unknown, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
    return this.send<T>('DELETE', path, { json: body, timeoutMs });
  }

  postMultipart<T>(path: string, form: FormData, timeoutMs = AI_TIMEOUT_MS): Promise<T> {
    return this.send<T>('POST', path, { form, timeoutMs });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const query = options.query ? `?${new URLSearchParams(options.query).toString()}` : '';
    const headers: Record<string, string> = { Accept: 'application/json', [CSRF_HEADER]: '1' };
    let body: BodyInit | undefined;
    if (options.form) {
      body = options.form;
    } else if (options.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.json);
    }
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}${query}`, {
        method,
        headers,
        body,
        credentials: 'same-origin',
        signal: AbortSignal.timeout(options.timeoutMs),
      });
    } catch (error) {
      throw toApiException(error);
    }
    return this.processResponse<T>(response);
  }

  private async processResponse<T>(response: Response): Promise<T> {
    const text = await response.text();
    let parsed: unknown;
    let parseFailed = false;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parseFailed = true;
      }
    }
    if (response.ok) {
      if (parseFailed) throw new ApiException(GENERIC_ERROR, response.status);
      return (text.length === 0 ? {} : parsed) as T;
    }
    throw new ApiException(messageFromResponse(response.status, parsed), response.status);
  }
}
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `cd web && npx vitest run tests/unit/http-client.test.ts`
Expected: PASS (9 tests).

- [ ] **Step 5: Commit**

```bash
git add web/src/core web/tests/unit/http-client.test.ts
git commit -m "feat(web): add api errors, endpoints mirror and HttpClient with indonesian messages"
```

---

### Task 7: Keamanan BFF — CSRF & penyelesai upstream (allow-list)

**Files:**
- Modify: `web/src/core/security/csrf.ts`
- Create: `web/src/core/network/upstream.ts`
- Test: `web/tests/unit/csrf.test.ts`, `web/tests/unit/upstream.test.ts`

**Interfaces:**
- Consumes: `ApiEndpoints` (Task 6).
- Produces:
  - `isRequestAllowed(method: string, headers: {get(name: string): string | null}): boolean`
  - `resolveUpstreamUrl(base: string, segments: string[], search?: string): URL | null`
  - `limitBodyStream(body: ReadableStream<Uint8Array>, maxBytes: number): ReadableStream<Uint8Array>`
  - `MAX_BODY_BYTES = 11 * 1024 * 1024`

- [ ] **Step 1: Tulis tes yang gagal**

`web/tests/unit/csrf.test.ts`:
```ts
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
```

`web/tests/unit/upstream.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { ApiEndpoints } from '@/core/network/api-endpoints';
import { limitBodyStream, resolveUpstreamUrl } from '@/core/network/upstream';

const BASE = 'https://hf.example/api/v1';

describe('resolveUpstreamUrl', () => {
  it('meneruskan path yang diizinkan beserta query', () => {
    expect(resolveUpstreamUrl(BASE, ['triage', 'chat'])?.toString()).toBe('https://hf.example/api/v1/triage/chat');
    expect(resolveUpstreamUrl(BASE, ['radar', 'nearby'], '?lat=1&lng=2')?.toString()).toBe(
      'https://hf.example/api/v1/radar/nearby?lat=1&lng=2',
    );
    expect(resolveUpstreamUrl(`${BASE}/`, ['health'])?.toString()).toBe('https://hf.example/api/v1/health');
    expect(resolveUpstreamUrl(BASE, ['auth', 'me'])?.toString()).toBe('https://hf.example/api/v1/auth/me');
  });

  it('seluruh endpoint mobile lolos allow-list', () => {
    for (const path of Object.values(ApiEndpoints)) {
      const segments = path.split('/').filter(Boolean);
      expect(resolveUpstreamUrl(BASE, segments), path).not.toBeNull();
    }
  });

  it('menolak path di luar allow-list', () => {
    expect(resolveUpstreamUrl(BASE, [])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['admin'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['auth', 'login'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage'])).toBeNull();
  });

  it('menolak path traversal dan karakter berbahaya', () => {
    expect(resolveUpstreamUrl(BASE, ['..', 'secret'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', '..', 'x'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', 'a/b'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', 'a\\b'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', 'a?x=1'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', 'a#b'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', ''])).toBeNull();
  });
});

describe('limitBodyStream', () => {
  const streamOf = (...chunks: string[]) =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    });

  it('meneruskan body di bawah batas', async () => {
    const text = await new Response(limitBodyStream(streamOf('abc', 'def'), 10)).text();
    expect(text).toBe('abcdef');
  });

  it('menggagalkan stream yang melewati batas', async () => {
    await expect(new Response(limitBodyStream(streamOf('abc', 'def'), 5)).text()).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `cd web && npx vitest run tests/unit/csrf.test.ts tests/unit/upstream.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

`web/src/core/security/csrf.ts` (menimpa isi Task 6):
```ts
// Perlindungan CSRF untuk BFF: header kustom + pencocokan Origin dengan Host.
export const CSRF_HEADER = 'x-healty-csrf';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export interface HeaderReader {
  get(name: string): string | null;
}

export function isRequestAllowed(method: string, headers: HeaderReader): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;
  if (headers.get(CSRF_HEADER) !== '1') return false;
  const origin = headers.get('origin');
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
```

`web/src/core/network/upstream.ts`:
```ts
// Allow-list path yang boleh diteruskan BFF ke backend Hugging Face.
const ALLOWED_PREFIXES = ['triage', 'lab', 'skin', 'wound', 'radar', 'pharmacy', 'soap', 'privacy', 'reminders'];
const ALLOWED_EXACT = new Set(['health', 'auth/me']);

// Sama dengan batas backend: 10 MB berkas + 1 MB overhead multipart.
export const MAX_BODY_BYTES = 11 * 1024 * 1024;

// eslint-disable-next-line no-control-regex
const UNSAFE_SEGMENT = /[\\/?#\u0000-\u001f]/;

export function resolveUpstreamUrl(base: string, segments: string[], search = ''): URL | null {
  if (segments.length === 0) return null;
  for (const segment of segments) {
    if (segment === '' || segment === '.' || segment === '..' || UNSAFE_SEGMENT.test(segment)) return null;
  }
  const path = segments.join('/');
  const allowed = ALLOWED_EXACT.has(path) || ALLOWED_PREFIXES.some((prefix) => path.startsWith(`${prefix}/`));
  if (!allowed) return null;
  const baseUrl = new URL(`${base.replace(/\/+$/, '')}/`);
  const query = search === '' ? '' : search.startsWith('?') ? search : `?${search}`;
  const url = new URL(`${path}${query}`, baseUrl);
  if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) return null;
  return url;
}

export function limitBodyStream(body: ReadableStream<Uint8Array>, maxBytes: number): ReadableStream<Uint8Array> {
  let seen = 0;
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        seen += chunk.byteLength;
        if (seen > maxBytes) {
          controller.error(new RangeError('Isi permintaan terlalu besar.'));
          return;
        }
        controller.enqueue(chunk);
      },
    }),
  );
}
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `cd web && npx vitest run tests/unit/csrf.test.ts tests/unit/upstream.test.ts tests/unit/http-client.test.ts`
Expected: PASS semua (tes Task 6 tetap hijau karena `CSRF_HEADER` tetap diekspor).

- [ ] **Step 5: Commit**

```bash
git add web/src/core web/tests/unit/csrf.test.ts web/tests/unit/upstream.test.ts
git commit -m "feat(web): add csrf guard, upstream allow-list resolver and body size limiter"
```

---

### Task 8: Domain autentikasi — entity, error, repository, use case

**Files:**
- Create: `web/src/domain/entities/auth-session.ts`, `web/src/domain/entities/email.ts`, `web/src/domain/errors/auth-errors.ts`, `web/src/domain/repositories/auth-repository.ts`, `web/src/domain/usecases/sign-in-patient.ts`, `web/src/domain/usecases/sign-up-patient.ts`, `web/src/domain/usecases/request-password-recovery.ts`, `web/src/domain/usecases/resolve-session.ts`
- Test: `web/tests/unit/auth-usecases.test.ts`

**Interfaces:**
- Produces:
  - `AuthSession { accessToken: string; refreshToken: string; expiresAt: number /* epoch ms */ }`, `StoredSession { accessToken: string | null; refreshToken: string; expiresAt: number }`
  - `isValidEmail(email: string): boolean`
  - `AuthError`, `AuthUnavailable extends AuthError`, `InvalidRefreshSession extends AuthError`
  - `IAuthRepository { signIn(email, password): Promise<AuthSession>; signUp(email, password): Promise<AuthSession | null>; recoverPassword(email): Promise<void>; refresh(refreshToken): Promise<AuthSession> }`
  - `SignInPatientUseCase(auth).execute(email, password): Promise<AuthSession>`
  - `SignUpPatientUseCase(auth).execute(email, password): Promise<AuthSession | null>`
  - `RequestPasswordRecoveryUseCase(auth).execute(email): Promise<void>`
  - `ResolveSessionUseCase(auth, now?).execute(stored: StoredSession | null): Promise<SessionResolution>` dengan `SessionResolution = { status: 'signed-out'; clearCookies: boolean } | { status: 'active'; accessToken: string; refreshed: AuthSession | null }`

- [ ] **Step 1: Tulis tes yang gagal**

`web/tests/unit/auth-usecases.test.ts`:
```ts
import { describe, expect, it, vi } from 'vitest';
import type { AuthSession, StoredSession } from '@/domain/entities/auth-session';
import { AuthError, AuthUnavailable, InvalidRefreshSession } from '@/domain/errors/auth-errors';
import type { IAuthRepository } from '@/domain/repositories/auth-repository';
import { RequestPasswordRecoveryUseCase } from '@/domain/usecases/request-password-recovery';
import { ResolveSessionUseCase } from '@/domain/usecases/resolve-session';
import { SignInPatientUseCase } from '@/domain/usecases/sign-in-patient';
import { SignUpPatientUseCase } from '@/domain/usecases/sign-up-patient';

const NOW = 1_000_000;
const session = (n: number): AuthSession => ({
  accessToken: `at-${n}`,
  refreshToken: `rt-${n}`,
  expiresAt: NOW + 3_600_000,
});

function fakeRepo(overrides: Partial<IAuthRepository> = {}): IAuthRepository & Record<keyof IAuthRepository, ReturnType<typeof vi.fn>> {
  return {
    signIn: vi.fn(async () => session(1)),
    signUp: vi.fn(async () => null),
    recoverPassword: vi.fn(async () => undefined),
    refresh: vi.fn(async () => session(2)),
    ...overrides,
  } as never;
}

describe('SignInPatientUseCase', () => {
  it('menolak email tidak valid dan kata sandi kosong tanpa memanggil repository', async () => {
    const repo = fakeRepo();
    const useCase = new SignInPatientUseCase(repo);
    await expect(useCase.execute('bukan-email', 'x')).rejects.toThrow('Masukkan email yang valid.');
    await expect(useCase.execute('a@b.co', '')).rejects.toThrow('Masukkan kata sandi.');
    expect(repo.signIn).not.toHaveBeenCalled();
  });

  it('memangkas email sebelum masuk', async () => {
    const repo = fakeRepo();
    await new SignInPatientUseCase(repo).execute('  a@b.co  ', 'rahasia123');
    expect(repo.signIn).toHaveBeenCalledWith('a@b.co', 'rahasia123');
  });
});

describe('SignUpPatientUseCase', () => {
  it('mewajibkan kata sandi minimal 8 karakter', async () => {
    const repo = fakeRepo();
    await expect(new SignUpPatientUseCase(repo).execute('a@b.co', '1234567')).rejects.toThrow(
      'Kata sandi harus terdiri dari minimal 8 karakter.',
    );
    expect(repo.signUp).not.toHaveBeenCalled();
  });

  it('mengembalikan null bila perlu konfirmasi email', async () => {
    const repo = fakeRepo();
    expect(await new SignUpPatientUseCase(repo).execute('a@b.co', '12345678')).toBeNull();
  });
});

describe('RequestPasswordRecoveryUseCase', () => {
  it('menolak email tidak valid', async () => {
    const repo = fakeRepo();
    await expect(new RequestPasswordRecoveryUseCase(repo).execute('x')).rejects.toThrow(
      'Masukkan alamat email yang valid untuk meminta tautan pemulihan.',
    );
    expect(repo.recoverPassword).not.toHaveBeenCalled();
  });

  it('meneruskan email yang sudah dipangkas', async () => {
    const repo = fakeRepo();
    await new RequestPasswordRecoveryUseCase(repo).execute(' a@b.co ');
    expect(repo.recoverPassword).toHaveBeenCalledWith('a@b.co');
  });
});

describe('ResolveSessionUseCase', () => {
  const stored = (over: Partial<StoredSession> = {}): StoredSession => ({
    accessToken: 'at-old',
    refreshToken: 'rt-old',
    expiresAt: NOW + 3_600_000,
    ...over,
  });

  it('signed-out tanpa cookie', async () => {
    const result = await new ResolveSessionUseCase(fakeRepo(), () => NOW).execute(null);
    expect(result).toEqual({ status: 'signed-out', clearCookies: false });
  });

  it('memakai token yang masih berlaku > 60 detik tanpa refresh', async () => {
    const repo = fakeRepo();
    const result = await new ResolveSessionUseCase(repo, () => NOW).execute(stored());
    expect(result).toEqual({ status: 'active', accessToken: 'at-old', refreshed: null });
    expect(repo.refresh).not.toHaveBeenCalled();
  });

  it('refresh bila token hampir kedaluwarsa (< 60 detik)', async () => {
    const repo = fakeRepo();
    const result = await new ResolveSessionUseCase(repo, () => NOW).execute(stored({ expiresAt: NOW + 30_000 }));
    expect(repo.refresh).toHaveBeenCalledWith('rt-old');
    expect(result).toEqual({ status: 'active', accessToken: 'at-2', refreshed: session(2) });
  });

  it('refresh bila cookie access token sudah hilang', async () => {
    const repo = fakeRepo();
    await new ResolveSessionUseCase(repo, () => NOW).execute(stored({ accessToken: null }));
    expect(repo.refresh).toHaveBeenCalledTimes(1);
  });

  it('refresh token tidak valid => signed-out dan cookie dihapus', async () => {
    const repo = fakeRepo({ refresh: vi.fn(async () => { throw new InvalidRefreshSession(); }) });
    const result = await new ResolveSessionUseCase(repo, () => NOW).execute(stored({ accessToken: null }));
    expect(result).toEqual({ status: 'signed-out', clearCookies: true });
  });

  it('kegagalan sementara dilempar ulang dan cookie tidak dihapus', async () => {
    const repo = fakeRepo({ refresh: vi.fn(async () => { throw new AuthUnavailable('mati'); }) });
    await expect(
      new ResolveSessionUseCase(repo, () => NOW).execute(stored({ accessToken: null })),
    ).rejects.toBeInstanceOf(AuthUnavailable);
  });

  it('refresh serentak dengan token sama hanya memanggil repository sekali (single-flight)', async () => {
    const repo = fakeRepo();
    const useCase = new ResolveSessionUseCase(repo, () => NOW);
    const input = stored({ accessToken: null });
    const [a, b] = await Promise.all([useCase.execute(input), useCase.execute(input)]);
    expect(repo.refresh).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
  });
});

describe('AuthError hierarchy', () => {
  it('AuthUnavailable dan InvalidRefreshSession adalah AuthError', () => {
    expect(new AuthUnavailable('x')).toBeInstanceOf(AuthError);
    expect(new InvalidRefreshSession()).toBeInstanceOf(AuthError);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `cd web && npx vitest run tests/unit/auth-usecases.test.ts`
Expected: FAIL (modul belum ada).

- [ ] **Step 3: Implementasi domain**

`web/src/domain/entities/auth-session.ts`:
```ts
export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch milidetik saat access token kedaluwarsa. */
  expiresAt: number;
}

export interface StoredSession {
  /** null bila cookie access token sudah kedaluwarsa tetapi refresh token masih ada. */
  accessToken: string | null;
  refreshToken: string;
  expiresAt: number;
}
```

`web/src/domain/entities/email.ts`:
```ts
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Aturan sama dengan login_screen.dart. */
export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}
```

`web/src/domain/errors/auth-errors.ts`:
```ts
export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

/** Penyedia login tidak dapat dihubungi / merespons error server. */
export class AuthUnavailable extends AuthError {
  constructor(message: string) {
    super(message);
    this.name = 'AuthUnavailable';
  }
}

/** Refresh token ditolak (kedaluwarsa/dicabut): sesi harus dibersihkan. */
export class InvalidRefreshSession extends AuthError {
  constructor() {
    super('Sesi login tidak valid atau telah berakhir.');
    this.name = 'InvalidRefreshSession';
  }
}
```

`web/src/domain/repositories/auth-repository.ts`:
```ts
import type { AuthSession } from '../entities/auth-session';

export interface IAuthRepository {
  signIn(email: string, password: string): Promise<AuthSession>;
  /** null = akun dibuat tetapi perlu konfirmasi email (belum ada sesi). */
  signUp(email: string, password: string): Promise<AuthSession | null>;
  recoverPassword(email: string): Promise<void>;
  refresh(refreshToken: string): Promise<AuthSession>;
}
```

`web/src/domain/usecases/sign-in-patient.ts`:
```ts
import type { AuthSession } from '../entities/auth-session';
import { isValidEmail } from '../entities/email';
import { AuthError } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

export class SignInPatientUseCase {
  constructor(private readonly auth: IAuthRepository) {}

  async execute(email: string, password: string): Promise<AuthSession> {
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) throw new AuthError('Masukkan email yang valid.');
    if (password.length === 0) throw new AuthError('Masukkan kata sandi.');
    return this.auth.signIn(trimmed, password);
  }
}
```

`web/src/domain/usecases/sign-up-patient.ts`:
```ts
import type { AuthSession } from '../entities/auth-session';
import { isValidEmail } from '../entities/email';
import { AuthError } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

export class SignUpPatientUseCase {
  constructor(private readonly auth: IAuthRepository) {}

  async execute(email: string, password: string): Promise<AuthSession | null> {
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) throw new AuthError('Masukkan email yang valid.');
    if (password.length < 8) throw new AuthError('Kata sandi harus terdiri dari minimal 8 karakter.');
    return this.auth.signUp(trimmed, password);
  }
}
```

`web/src/domain/usecases/request-password-recovery.ts`:
```ts
import { isValidEmail } from '../entities/email';
import { AuthError } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

export class RequestPasswordRecoveryUseCase {
  constructor(private readonly auth: IAuthRepository) {}

  async execute(email: string): Promise<void> {
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) {
      throw new AuthError('Masukkan alamat email yang valid untuk meminta tautan pemulihan.');
    }
    await this.auth.recoverPassword(trimmed);
  }
}
```

`web/src/domain/usecases/resolve-session.ts`:
```ts
import type { AuthSession, StoredSession } from '../entities/auth-session';
import { InvalidRefreshSession } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

const REFRESH_MARGIN_MS = 60_000;

export type SessionResolution =
  | { status: 'signed-out'; clearCookies: boolean }
  | { status: 'active'; accessToken: string; refreshed: AuthSession | null };

/** Padanan SupabaseAuthRepository.getAccessToken(): refresh 60 detik sebelum kedaluwarsa, single-flight. */
export class ResolveSessionUseCase {
  private readonly inflight = new Map<string, Promise<AuthSession>>();

  constructor(
    private readonly auth: IAuthRepository,
    private readonly now: () => number = Date.now,
  ) {}

  async execute(stored: StoredSession | null): Promise<SessionResolution> {
    if (!stored) return { status: 'signed-out', clearCookies: false };
    if (stored.accessToken && stored.expiresAt - this.now() > REFRESH_MARGIN_MS) {
      return { status: 'active', accessToken: stored.accessToken, refreshed: null };
    }
    try {
      const session = await this.refreshOnce(stored.refreshToken);
      return { status: 'active', accessToken: session.accessToken, refreshed: session };
    } catch (error) {
      if (error instanceof InvalidRefreshSession) return { status: 'signed-out', clearCookies: true };
      throw error;
    }
  }

  private refreshOnce(refreshToken: string): Promise<AuthSession> {
    const pending = this.inflight.get(refreshToken);
    if (pending) return pending;
    const task = this.auth.refresh(refreshToken).finally(() => this.inflight.delete(refreshToken));
    this.inflight.set(refreshToken, task);
    return task;
  }
}
```

- [ ] **Step 4: Jalankan tes + penjaga arsitektur**

Run: `cd web && npx vitest run tests/unit/auth-usecases.test.ts && npm run arch:check`
Expected: PASS (13 tests); `Arsitektur OK`.

- [ ] **Step 5: Commit**

```bash
git add web/src/domain web/tests/unit/auth-usecases.test.ts
git commit -m "feat(web): add auth domain entities, repository contract and fat use cases"
```

---

### Task 9: Data autentikasi — repository Supabase REST & cookie sesi

**Files:**
- Create: `web/src/data/auth/supabase-auth-repository.ts`, `web/src/data/auth/session-cookies.ts`, `web/src/data/auth/next-cookie-store.ts`
- Test: `web/tests/unit/supabase-auth-repository.test.ts`, `web/tests/unit/session-cookies.test.ts`

**Interfaces:**
- Consumes: `IAuthRepository`, `AuthSession`, `StoredSession`, error auth (Task 8).
- Produces:
  - `SupabaseAuthRepository(config: {url: string; publishableKey: string; recoveryRedirectUrl: string; fetchImpl?: typeof fetch; now?: () => number}) implements IAuthRepository`
  - `SESSION_COOKIES = {access:'healty_at', refresh:'healty_rt', expires:'healty_exp'}`, `CookieOptions`, `CookieStore {get(name): string|undefined; set(name, value, options): void; delete(name): void}`
  - `readStoredSession(store): StoredSession | null`, `writeSession(store, session, secure, now?): void`, `clearSession(store): void`
  - `fromNextCookies(jar): CookieStore`

- [ ] **Step 1: Tulis tes yang gagal**

`web/tests/unit/supabase-auth-repository.test.ts`:
```ts
import { describe, expect, it, vi } from 'vitest';
import { SupabaseAuthRepository } from '@/data/auth/supabase-auth-repository';
import { AuthError, AuthUnavailable, InvalidRefreshSession } from '@/domain/errors/auth-errors';

const NOW = 1_000_000;
const URL_BASE = 'https://sb.example';
const KEY = 'sb_publishable_test';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const tokens = { access_token: 'at', refresh_token: 'rt', expires_in: 3600 };

function repoWith(impl: (url: string, init: RequestInit) => Promise<Response>) {
  const fetchImpl = vi.fn(impl);
  const repo = new SupabaseAuthRepository({
    url: URL_BASE,
    publishableKey: KEY,
    recoveryRedirectUrl: 'http://localhost:3000/atur-ulang-sandi',
    fetchImpl: fetchImpl as unknown as typeof fetch,
    now: () => NOW,
  });
  return { repo, fetchImpl };
}

describe('SupabaseAuthRepository.signIn', () => {
  it('memanggil grant password dan memetakan sesi', async () => {
    const { repo, fetchImpl } = repoWith(async () => json(200, tokens));
    const session = await repo.signIn('a@b.co', 'rahasia123');
    expect(session).toEqual({ accessToken: 'at', refreshToken: 'rt', expiresAt: NOW + 3_600_000 });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${URL_BASE}/auth/v1/token?grant_type=password`);
    expect((init.headers as Record<string, string>).apikey).toBe(KEY);
    expect(JSON.parse(init.body as string)).toEqual({ email: 'a@b.co', password: 'rahasia123' });
  });

  it('memetakan pesan kredensial salah dan email belum dikonfirmasi', async () => {
    const wrong = repoWith(async () => json(400, { error_description: 'Invalid login credentials' }));
    await expect(wrong.repo.signIn('a@b.co', 'x')).rejects.toThrow('Email atau kata sandi salah. Silakan periksa kembali.');
    const unconfirmed = repoWith(async () => json(400, { msg: 'Email not confirmed' }));
    await expect(unconfirmed.repo.signIn('a@b.co', 'x')).rejects.toThrow(
      'Email belum dikonfirmasi. Periksa kotak masuk atau spam email Anda.',
    );
  });

  it('memakai pesan umum bila 401 tanpa deskripsi', async () => {
    const { repo } = repoWith(async () => json(401, {}));
    await expect(repo.signIn('a@b.co', 'x')).rejects.toThrow(
      'Email, kata sandi, atau sesi tidak valid. Silakan masuk kembali.',
    );
  });

  it('5xx dan kegagalan jaringan menjadi AuthUnavailable', async () => {
    const server = repoWith(async () => json(500, {}));
    await expect(server.repo.signIn('a@b.co', 'x')).rejects.toBeInstanceOf(AuthUnavailable);
    const network = repoWith(async () => { throw new TypeError('fetch failed'); });
    await expect(network.repo.signIn('a@b.co', 'x')).rejects.toThrow(
      'Layanan login sedang tidak tersedia. Coba kembali nanti.',
    );
  });

  it('respons sesi tidak lengkap ditolak', async () => {
    const { repo } = repoWith(async () => json(200, { access_token: 'at' }));
    await expect(repo.signIn('a@b.co', 'x')).rejects.toThrow('Respons sesi tidak lengkap.');
  });
});

describe('SupabaseAuthRepository.refresh', () => {
  it('memakai grant refresh_token', async () => {
    const { repo, fetchImpl } = repoWith(async () => json(200, tokens));
    await repo.refresh('rt-lama');
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${URL_BASE}/auth/v1/token?grant_type=refresh_token`);
    expect(JSON.parse(init.body as string)).toEqual({ refresh_token: 'rt-lama' });
  });

  it('400/401 => InvalidRefreshSession', async () => {
    const { repo } = repoWith(async () => json(400, {}));
    await expect(repo.refresh('rt')).rejects.toBeInstanceOf(InvalidRefreshSession);
  });
});

describe('SupabaseAuthRepository.signUp', () => {
  it('mengembalikan sesi bila token langsung diberikan', async () => {
    const { repo } = repoWith(async () => json(200, tokens));
    expect((await repo.signUp('a@b.co', '12345678'))?.accessToken).toBe('at');
  });

  it('mengembalikan null bila perlu konfirmasi email', async () => {
    const { repo } = repoWith(async () => json(200, { id: 'u1' }));
    expect(await repo.signUp('a@b.co', '12345678')).toBeNull();
  });

  it('memetakan email sudah terdaftar, sandi lemah, dan rate limit', async () => {
    const exists = repoWith(async () => json(422, { error_code: 'user_already_exists' }));
    await expect(exists.repo.signUp('a@b.co', '12345678')).rejects.toThrow(
      'Email ini sudah terdaftar. Silakan pilih tab "Masuk" dengan kata sandi Anda.',
    );
    const weak = repoWith(async () => json(422, { error_code: 'weak_password' }));
    await expect(weak.repo.signUp('a@b.co', '12345678')).rejects.toThrow(
      'Kata sandi terlalu pendek. Gunakan minimal 8 karakter.',
    );
    const limited = repoWith(async () => json(429, {}));
    await expect(limited.repo.signUp('a@b.co', '12345678')).rejects.toThrow(
      'Terlalu banyak permintaan pendaftaran. Silakan tunggu 60 detik sebelum mencoba lagi.',
    );
  });

  it('error lain memakai pesan umum atau msg dari server', async () => {
    const generic = repoWith(async () => json(500, {}));
    await expect(generic.repo.signUp('a@b.co', '12345678')).rejects.toThrow(
      'Akun belum dapat dibuat. Periksa data dan coba lagi.',
    );
    const custom = repoWith(async () => json(400, { msg: 'Pesan khusus' }));
    await expect(custom.repo.signUp('a@b.co', '12345678')).rejects.toThrow('Pesan khusus');
  });
});

describe('SupabaseAuthRepository.recoverPassword', () => {
  it('mengirim email dengan redirect_to ter-encode', async () => {
    const { repo, fetchImpl } = repoWith(async () => new Response(null, { status: 200 }));
    await repo.recoverPassword('a@b.co');
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      `${URL_BASE}/auth/v1/recover?redirect_to=${encodeURIComponent('http://localhost:3000/atur-ulang-sandi')}`,
    );
    expect(JSON.parse(init.body as string)).toEqual({ email: 'a@b.co' });
  });

  it('status selain 200/204 ditolak', async () => {
    const { repo } = repoWith(async () => json(500, {}));
    await expect(repo.recoverPassword('a@b.co')).rejects.toThrow(
      'Permintaan pemulihan belum dapat diproses. Coba lagi nanti.',
    );
    await expect(repo.recoverPassword('a@b.co')).rejects.toBeInstanceOf(AuthError);
  });
});
```

`web/tests/unit/session-cookies.test.ts`:
```ts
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
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `cd web && npx vitest run tests/unit/supabase-auth-repository.test.ts tests/unit/session-cookies.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

`web/src/data/auth/supabase-auth-repository.ts`:
```ts
import type { AuthSession } from '@/domain/entities/auth-session';
import { AuthError, AuthUnavailable, InvalidRefreshSession } from '@/domain/errors/auth-errors';
import type { IAuthRepository } from '@/domain/repositories/auth-repository';

const TIMEOUT_MS = 15_000;
const UNAVAILABLE = 'Layanan login sedang tersedia. Coba kembali nanti.'.replace('sedang tersedia', 'sedang tidak tersedia');

export interface SupabaseAuthConfig {
  url: string;
  publishableKey: string;
  recoveryRedirectUrl: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

type JsonObject = Record<string, unknown>;

async function readObject(response: Response): Promise<JsonObject | null> {
  try {
    const value: unknown = await response.json();
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : null;
  } catch {
    return null;
  }
}

const text = (value: unknown): string => (value === undefined || value === null ? '' : String(value));

/** Port SupabaseAuthRepository (Dart): Supabase REST tanpa SDK; hanya dijalankan di server. */
export class SupabaseAuthRepository implements IAuthRepository {
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;

  constructor(private readonly config: SupabaseAuthConfig) {
    this.fetchImpl = config.fetchImpl ?? ((input, init) => fetch(input, init));
    this.now = config.now ?? Date.now;
  }

  signIn(email: string, password: string): Promise<AuthSession> {
    return this.tokenRequest('password', { email: email.trim(), password });
  }

  refresh(refreshToken: string): Promise<AuthSession> {
    return this.tokenRequest('refresh_token', { refresh_token: refreshToken });
  }

  async signUp(email: string, password: string): Promise<AuthSession | null> {
    const response = await this.post('/auth/v1/signup', { email: email.trim(), password });
    if (response.status !== 200 && response.status !== 201) {
      throw new AuthError(await this.signUpErrorMessage(response));
    }
    const data = await readObject(response);
    if (!data) throw new AuthError('Respons pendaftaran tidak valid.');
    const hasSession =
      typeof data.access_token === 'string' &&
      typeof data.refresh_token === 'string' &&
      typeof data.expires_in === 'number';
    return hasSession ? this.toSession(data) : null;
  }

  async recoverPassword(email: string): Promise<void> {
    const redirect = encodeURIComponent(this.config.recoveryRedirectUrl);
    const response = await this.post(`/auth/v1/recover?redirect_to=${redirect}`, { email: email.trim() });
    if (response.status !== 200 && response.status !== 204) {
      throw new AuthError('Permintaan pemulihan belum dapat diproses. Coba lagi nanti.');
    }
  }

  private async post(path: string, body: unknown): Promise<Response> {
    try {
      return await this.fetchImpl(`${this.config.url}${path}`, {
        method: 'POST',
        headers: { apikey: this.config.publishableKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: 'error',
      });
    } catch {
      throw new AuthUnavailable(UNAVAILABLE);
    }
  }

  private async tokenRequest(grant: 'password' | 'refresh_token', body: unknown): Promise<AuthSession> {
    const response = await this.post(`/auth/v1/token?grant_type=${grant}`, body);
    if (response.status === 400 || response.status === 401) {
      if (grant === 'refresh_token') throw new InvalidRefreshSession();
      throw new AuthError(await this.loginErrorMessage(response));
    }
    if (response.status !== 200) throw new AuthUnavailable(UNAVAILABLE);
    const data = await readObject(response);
    if (!data) throw new AuthError('Respons login tidak valid.');
    return this.toSession(data);
  }

  private toSession(data: JsonObject): AuthSession {
    const { access_token: access, refresh_token: refresh, expires_in: expiry } = data;
    if (typeof access !== 'string' || !access || typeof refresh !== 'string' || !refresh || typeof expiry !== 'number' || expiry <= 0) {
      throw new AuthError('Respons sesi tidak lengkap.');
    }
    return { accessToken: access, refreshToken: refresh, expiresAt: this.now() + expiry * 1000 };
  }

  private async loginErrorMessage(response: Response): Promise<string> {
    const data = await readObject(response);
    const description = text(data?.error_description || data?.msg || data?.message).toLowerCase();
    if (description.includes('invalid login credentials')) return 'Email atau kata sandi salah. Silakan periksa kembali.';
    if (description.includes('email not confirmed')) {
      return 'Email belum dikonfirmasi. Periksa kotak masuk atau spam email Anda.';
    }
    if (description) return text(data?.error_description || data?.msg || data?.message);
    return 'Email, kata sandi, atau sesi tidak valid. Silakan masuk kembali.';
  }

  private async signUpErrorMessage(response: Response): Promise<string> {
    const data = await readObject(response);
    const code = text(data?.error_code ?? data?.code);
    const message = text(data?.msg ?? data?.message);
    const lower = message.toLowerCase();
    if (code === 'user_already_exists' || lower.includes('already registered') || lower.includes('already exists')) {
      return 'Email ini sudah terdaftar. Silakan pilih tab "Masuk" dengan kata sandi Anda.';
    }
    if (code === 'weak_password' || lower.includes('at least')) {
      return 'Kata sandi terlalu pendek. Gunakan minimal 8 karakter.';
    }
    if (code === 'over_email_send_rate_limit' || response.status === 429) {
      return 'Terlalu banyak permintaan pendaftaran. Silakan tunggu 60 detik sebelum mencoba lagi.';
    }
    return message || 'Akun belum dapat dibuat. Periksa data dan coba lagi.';
  }
}
```
> Catatan: konstanta `UNAVAILABLE` di atas sengaja ditulis lugas — **ganti baris tersebut** menjadi literal biasa `const UNAVAILABLE = 'Layanan login sedang tidak tersedia. Coba kembali nanti.';` (jangan pakai `.replace`).

`web/src/data/auth/session-cookies.ts`:
```ts
import type { AuthSession, StoredSession } from '@/domain/entities/auth-session';

export const SESSION_COOKIES = { access: 'healty_at', refresh: 'healty_rt', expires: 'healty_exp' } as const;

const REFRESH_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export interface CookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: 'lax';
  path: '/';
  maxAge: number;
}

export interface CookieStore {
  get(name: string): string | undefined;
  set(name: string, value: string, options: CookieOptions): void;
  delete(name: string): void;
}

export function readStoredSession(store: CookieStore): StoredSession | null {
  const refreshToken = store.get(SESSION_COOKIES.refresh);
  const expiresAt = Number(store.get(SESSION_COOKIES.expires));
  if (!refreshToken || !Number.isFinite(expiresAt) || expiresAt <= 0) return null;
  return { accessToken: store.get(SESSION_COOKIES.access) ?? null, refreshToken, expiresAt };
}

export function writeSession(store: CookieStore, session: AuthSession, secure: boolean, now: number = Date.now()): void {
  const base = { httpOnly: true, secure, sameSite: 'lax', path: '/' } as const;
  const accessMaxAge = Math.max(1, Math.floor((session.expiresAt - now) / 1000));
  store.set(SESSION_COOKIES.access, session.accessToken, { ...base, maxAge: accessMaxAge });
  store.set(SESSION_COOKIES.refresh, session.refreshToken, { ...base, maxAge: REFRESH_MAX_AGE_SECONDS });
  store.set(SESSION_COOKIES.expires, String(session.expiresAt), { ...base, maxAge: REFRESH_MAX_AGE_SECONDS });
}

export function clearSession(store: CookieStore): void {
  for (const name of Object.values(SESSION_COOKIES)) store.delete(name);
}
```

`web/src/data/auth/next-cookie-store.ts`:
```ts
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
```

- [ ] **Step 4: Perbaiki konstanta `UNAVAILABLE`, lalu jalankan tes + arsitektur**

Ubah baris `const UNAVAILABLE = ...replace(...)` di `supabase-auth-repository.ts` menjadi:
```ts
const UNAVAILABLE = 'Layanan login sedang tidak tersedia. Coba kembali nanti.';
```
Run: `cd web && npx vitest run tests/unit/supabase-auth-repository.test.ts tests/unit/session-cookies.test.ts && npm run arch:check`
Expected: PASS (semua tes), `Arsitektur OK`.

- [ ] **Step 5: Commit**

```bash
git add web/src/data web/tests/unit/supabase-auth-repository.test.ts web/tests/unit/session-cookies.test.ts
git commit -m "feat(web): add supabase rest auth repository and httpOnly session cookie store"
```

---

### Task 10: Route handler BFF (`/api/auth/*` dan `/api/healty/*`)

**Files:**
- Create: `web/src/app/api/_lib/context.ts`, `web/src/app/api/_lib/http.ts`, `web/src/app/api/_lib/session.ts`, `web/src/app/api/_lib/proxy.ts`, `web/src/app/api/auth/login/route.ts`, `web/src/app/api/auth/signup/route.ts`, `web/src/app/api/auth/recover/route.ts`, `web/src/app/api/auth/logout/route.ts`, `web/src/app/api/auth/session/route.ts`, `web/src/app/api/healty/[...path]/route.ts`

**Interfaces:**
- Consumes: semua dari Task 5–9.
- Produces (HTTP):
  - `POST /api/auth/login` `{email, password}` → `200 {signedIn:true}` + cookie; error `{detail}`
  - `POST /api/auth/signup` `{email, password}` → `200 {signedIn: boolean}` (`false` = cek email)
  - `POST /api/auth/recover` `{email}` → `200 {ok:true}`
  - `POST /api/auth/logout` → `200 {signedIn:false}` + cookie dihapus
  - `GET /api/auth/session` → `200 {signedIn: boolean}` (me-refresh sesi bila perlu)
  - `ANY /api/healty/<path>` → diteruskan ke HF dengan `Authorization: Bearer` bila sesi aktif.
  - Semua mutasi mewajibkan header `x-healty-csrf: 1` + `Origin` sama dengan host.

> Handler ini adalah perekat tipis di atas unit yang sudah teruji; verifikasinya adalah `typecheck` + `lint` + smoke test nyata di Task 11.

- [ ] **Step 1: Tulis `_lib/context.ts`, `_lib/http.ts`, `_lib/session.ts`**

`web/src/app/api/_lib/context.ts`:
```ts
import { loadServerEnv } from '@/core/config/env';
import { SupabaseAuthRepository } from '@/data/auth/supabase-auth-repository';
import { ResolveSessionUseCase } from '@/domain/usecases/resolve-session';

export const env = loadServerEnv();

export function createAuthRepository(recoveryRedirectUrl: string): SupabaseAuthRepository {
  return new SupabaseAuthRepository({
    url: env.supabaseUrl,
    publishableKey: env.supabasePublishableKey,
    recoveryRedirectUrl,
  });
}

/** Satu instance bersama agar refresh single-flight berlaku antar-request. */
export const authRepository = createAuthRepository('');
export const sessionResolver = new ResolveSessionUseCase(authRepository);
```

`web/src/app/api/_lib/http.ts`:
```ts
import { NextResponse } from 'next/server';
import { AuthError, AuthUnavailable } from '@/domain/errors/auth-errors';

export function jsonResponse(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function forbidden(): NextResponse {
  return jsonResponse({ detail: 'Permintaan ditolak.' }, 403);
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AuthUnavailable) return jsonResponse({ detail: error.message }, 503);
  if (error instanceof AuthError) return jsonResponse({ detail: error.message }, 400);
  return jsonResponse({ detail: 'Permintaan belum dapat diproses. Periksa koneksi lalu coba lagi.' }, 500);
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const value: unknown = await request.json();
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
```

`web/src/app/api/_lib/session.ts`:
```ts
import { cookies } from 'next/headers';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { clearSession, readStoredSession, writeSession } from '@/data/auth/session-cookies';
import type { SessionResolution } from '@/domain/usecases/resolve-session';
import { env, sessionResolver } from './context';

/** Membaca cookie sesi, me-refresh bila perlu, dan menyinkronkan cookie. */
export async function resolveRequestSession(): Promise<SessionResolution> {
  const store = fromNextCookies(await cookies());
  const resolution = await sessionResolver.execute(readStoredSession(store));
  if (resolution.status === 'active' && resolution.refreshed) {
    writeSession(store, resolution.refreshed, env.cookieSecure);
  }
  if (resolution.status === 'signed-out' && resolution.clearCookies) clearSession(store);
  return resolution;
}
```

- [ ] **Step 2: Tulis route `/api/auth/*`**

`web/src/app/api/auth/login/route.ts`:
```ts
import { cookies } from 'next/headers';
import { isRequestAllowed } from '@/core/security/csrf';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { writeSession } from '@/data/auth/session-cookies';
import { SignInPatientUseCase } from '@/domain/usecases/sign-in-patient';
import { authRepository, env } from '../../_lib/context';
import { errorResponse, forbidden, jsonResponse, readJsonBody } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  try {
    const session = await new SignInPatientUseCase(authRepository).execute(
      String(body.email ?? ''),
      String(body.password ?? ''),
    );
    writeSession(fromNextCookies(await cookies()), session, env.cookieSecure);
    return jsonResponse({ signedIn: true });
  } catch (error) {
    return errorResponse(error);
  }
}
```

`web/src/app/api/auth/signup/route.ts`:
```ts
import { cookies } from 'next/headers';
import { isRequestAllowed } from '@/core/security/csrf';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { writeSession } from '@/data/auth/session-cookies';
import { SignUpPatientUseCase } from '@/domain/usecases/sign-up-patient';
import { authRepository, env } from '../../_lib/context';
import { errorResponse, forbidden, jsonResponse, readJsonBody } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  try {
    const session = await new SignUpPatientUseCase(authRepository).execute(
      String(body.email ?? ''),
      String(body.password ?? ''),
    );
    if (session) writeSession(fromNextCookies(await cookies()), session, env.cookieSecure);
    return jsonResponse({ signedIn: session !== null });
  } catch (error) {
    return errorResponse(error);
  }
}
```

`web/src/app/api/auth/recover/route.ts`:
```ts
import { isRequestAllowed } from '@/core/security/csrf';
import { RequestPasswordRecoveryUseCase } from '@/domain/usecases/request-password-recovery';
import { createAuthRepository } from '../../_lib/context';
import { errorResponse, forbidden, jsonResponse, readJsonBody } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  const redirect = new URL('/atur-ulang-sandi', request.url).toString();
  try {
    await new RequestPasswordRecoveryUseCase(createAuthRepository(redirect)).execute(String(body.email ?? ''));
    return jsonResponse({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
```

`web/src/app/api/auth/logout/route.ts`:
```ts
import { cookies } from 'next/headers';
import { isRequestAllowed } from '@/core/security/csrf';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { clearSession } from '@/data/auth/session-cookies';
import { forbidden, jsonResponse } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  clearSession(fromNextCookies(await cookies()));
  return jsonResponse({ signedIn: false });
}
```

`web/src/app/api/auth/session/route.ts`:
```ts
import { errorResponse, jsonResponse } from '../../_lib/http';
import { resolveRequestSession } from '../../_lib/session';

export async function GET() {
  try {
    const resolution = await resolveRequestSession();
    return jsonResponse({ signedIn: resolution.status === 'active' });
  } catch (error) {
    return errorResponse(error);
  }
}
```

- [ ] **Step 3: Tulis proxy BFF**

`web/src/app/api/_lib/proxy.ts`:
```ts
import { AI_TIMEOUT_MS } from '@/core/network/http-client';
import { MAX_BODY_BYTES, limitBodyStream, resolveUpstreamUrl } from '@/core/network/upstream';
import { isRequestAllowed } from '@/core/security/csrf';
import { AuthError } from '@/domain/errors/auth-errors';
import { env } from './context';
import { forbidden, jsonResponse } from './http';
import { resolveRequestSession } from './session';

const FORWARDED_REQUEST_HEADERS = ['content-type', 'accept', 'accept-language'];
const FORWARDED_RESPONSE_HEADERS = ['content-type', 'content-disposition', 'retry-after'];

function pick(source: Headers, names: string[]): Headers {
  const out = new Headers();
  for (const name of names) {
    const value = source.get(name);
    if (value) out.set(name, value);
  }
  return out;
}

/** Meneruskan request ke backend Hugging Face. Isi request/response tidak pernah dicatat. */
export async function proxyToBackend(request: Request, segments: string[]): Promise<Response> {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const upstream = resolveUpstreamUrl(env.apiUrl, segments, new URL(request.url).search);
  if (!upstream) return jsonResponse({ detail: 'Layanan yang diminta belum tersedia. Coba lagi nanti.' }, 404);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return jsonResponse({ detail: 'Berkas terlalu besar. Maksimal 10 MB.' }, 413);
  }
  const headers = pick(request.headers, FORWARDED_REQUEST_HEADERS);
  try {
    const session = await resolveRequestSession();
    if (session.status === 'active') headers.set('authorization', `Bearer ${session.accessToken}`);
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD' && request.body !== null;
    const response = await fetch(upstream, {
      method: request.method,
      headers,
      body: hasBody ? limitBodyStream(request.body as ReadableStream<Uint8Array>, MAX_BODY_BYTES) : undefined,
      duplex: 'half',
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    } as RequestInit);
    if (response.status >= 300 && response.status < 400) {
      return jsonResponse({ detail: 'Layanan Healty memberi respons tidak terduga.' }, 502);
    }
    return new Response(response.body, { status: response.status, headers: pick(response.headers, FORWARDED_RESPONSE_HEADERS) });
  } catch (error) {
    if (error instanceof AuthError) return jsonResponse({ detail: error.message }, 503);
    return jsonResponse({ detail: 'Layanan Healty belum merespons. Periksa koneksi internet lalu coba lagi.' }, 504);
  }
}
```

`web/src/app/api/healty/[...path]/route.ts`:
```ts
import { proxyToBackend } from '../../_lib/proxy';

type Context = { params: Promise<{ path: string[] }> };

async function handler(request: Request, context: Context): Promise<Response> {
  const { path } = await context.params;
  return proxyToBackend(request, path);
}

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
```

- [ ] **Step 4: Jalankan verifikasi statis penuh**

Run: `cd web && npm run verify && npm run build`
Expected: `verify` hijau (tokens, arsitektur, lint, typecheck, seluruh tes); build sukses dan daftar route menampilkan `ƒ /api/auth/login`, `/api/auth/logout`, `/api/auth/recover`, `/api/auth/session`, `/api/auth/signup`, `/api/healty/[...path]`.
> Bila `typecheck` mengeluh tentang tipe `cookies` atau `RequestInit`, perbaiki pada adaptor/ cast yang bersangkutan **tanpa** mengubah perilaku; jangan menonaktifkan `strict`.

- [ ] **Step 5: Commit**

```bash
git add web/src/app/api
git commit -m "feat(web): add BFF proxy to Hugging Face backend and email/password auth route handlers"
```

---

### Task 11: Smoke test nyata, README, dan penutupan Plan 1

**Files:**
- Create: `web/scripts/smoke-bff.sh`, `web/README.md`
- Modify: `docs/PROGRESS.md` (tambah entri ringkas di bagian paling bawah)

**Interfaces:**
- Consumes: seluruh route Task 10 pada server dev `http://localhost:3000`.
- Produces: bukti bahwa proxy + login berfungsi nyata terhadap HF & Supabase.

- [ ] **Step 1: Tulis `web/scripts/smoke-bff.sh`**

```bash
#!/usr/bin/env bash
# Smoke test BFF terhadap server dev (npm run dev). Kredensial uji lewat env, tidak disimpan.
# Pakai: TEST_EMAIL=... TEST_PASSWORD=... bash scripts/smoke-bff.sh
set -u
BASE="${BASE_URL:-http://localhost:3000}"
JAR="$(mktemp)"
trap 'rm -f "$JAR"' EXIT
H=(-H "Origin: $BASE" -H "x-healty-csrf: 1" -H "Content-Type: application/json")

echo "1) health via proxy (publik):"
curl -s -o /dev/null -w "   HTTP %{http_code}\n" "$BASE/api/healty/health"

echo "2) path di luar allow-list harus 404:"
curl -s -o /dev/null -w "   HTTP %{http_code}\n" "$BASE/api/healty/admin/x"

echo "3) mutasi tanpa CSRF harus 403:"
curl -s -o /dev/null -w "   HTTP %{http_code}\n" -X POST -H "Content-Type: application/json" -d '{}' "$BASE/api/auth/login"

echo "4) login email salah format harus 400:"
curl -s -w "\n   HTTP %{http_code}\n" -X POST "${H[@]}" -d '{"email":"x","password":"y"}' "$BASE/api/auth/login"

if [ -n "${TEST_EMAIL:-}" ] && [ -n "${TEST_PASSWORD:-}" ]; then
  echo "5) login sungguhan:"
  curl -s -c "$JAR" -w "\n   HTTP %{http_code}\n" -X POST "${H[@]}" \
    -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" "$BASE/api/auth/login"
  echo "6) sesi aktif:"
  curl -s -b "$JAR" -c "$JAR" -w "\n   HTTP %{http_code}\n" "$BASE/api/auth/session"
  echo "7) panggilan terautentikasi (status persetujuan privasi):"
  curl -s -b "$JAR" -o /dev/null -w "   HTTP %{http_code}\n" "$BASE/api/healty/privacy/consent"
  echo "8) logout lalu sesi harus tidak aktif:"
  curl -s -b "$JAR" -c "$JAR" -o /dev/null -w "   HTTP %{http_code}\n" -X POST "${H[@]}" "$BASE/api/auth/logout"
  curl -s -b "$JAR" -w "\n   HTTP %{http_code}\n" "$BASE/api/auth/session"
else
  echo "5-8) dilewati: set TEST_EMAIL dan TEST_PASSWORD untuk uji login sungguhan."
fi
```

- [ ] **Step 2: Jalankan server dev dan smoke test publik**

Run (terminal 1): `cd web && npm run dev`
Run (terminal 2): `cd web && bash scripts/smoke-bff.sh`
Expected:
- (1) `HTTP 200` (HF Space bisa lambat saat cold start — ulangi bila 504/503).
- (2) `HTTP 404`
- (3) `HTTP 403`
- (4) `HTTP 400` dengan `{"detail":"Masukkan email yang valid."}`
- (5–8) dilewati.

- [ ] **Step 3: Smoke test login sungguhan (butuh akun uji dari Rafa)**

Run: `cd web && TEST_EMAIL='<email-uji>' TEST_PASSWORD='<sandi-uji>' bash scripts/smoke-bff.sh`
Expected:
- (5) `HTTP 200` `{"signedIn":true}`
- (6) `HTTP 200` `{"signedIn":true}`
- (7) `HTTP 200` (atau 4xx dengan `detail` dari backend — yang penting **bukan** 401, artinya token terkirim)
- (8) logout `HTTP 200`, lalu sesi `{"signedIn":false}`.
> Kredensial hanya lewat variabel lingkungan untuk satu perintah ini; jangan ditulis ke berkas atau commit.

- [ ] **Step 4: Tulis `web/README.md`**

```markdown
# HEALTY Web

Situs web HEALTY (landing page + aplikasi web) berbasis Next.js. Backend memakai Hugging Face; autentikasi memakai Supabase (email + kata sandi).

## Menjalankan
```bash
cd web
cp .env.example .env.local   # opsional; default sudah menunjuk ke HF & Supabase
npm install
npm run dev                  # http://localhost:3000
```

## Perintah
| Perintah | Fungsi |
| :--- | :--- |
| `npm run verify` | Token sinkron + arsitektur + lint + typecheck + tes (wajib hijau sebelum commit) |
| `npm run tokens:sync` | Bangkitkan `src/core/theme/tokens.css` dari `mobile/lib/core/theme/app_colors.dart` |
| `npm run arch:check` | Periksa aturan Clean Architecture + Ponytail |
| `bash scripts/smoke-bff.sh` | Smoke test proxy & login terhadap server dev |

## Arsitektur (cermin mobile & backend)
`domain` (TS murni) ← `data` ← `app/api` (route tipis). `presentation` memakai `domain`. Browser hanya memanggil origin sendiri (`/api/healty/*`, `/api/auth/*`); server Next menyisipkan token dari cookie `httpOnly` lalu meneruskan ke HF. Aturan Ponytail: tanpa library yang bisa diganti TS native; dependensi runtime hanya `next`, `react`, `react-dom`, `leaflet`.

## Keamanan
Cookie sesi `httpOnly; SameSite=Lax` (+`Secure` di production), perlindungan CSRF (header kustom + Origin), allow-list path proxy, batas body 11 MB, isi data medis tidak dicatat.

Rencana lengkap: `docs/superpowers/specs/2026-11-22-nextjs-web-master-plan.md`.
```

- [ ] **Step 5: Catat progres di `docs/PROGRESS.md`**

Tambahkan di akhir berkas:
```markdown

## Web (Next.js) — Plan 1 selesai: Fondasi + Core
- Proyek `web/` (Next.js 16, TS strict, Tailwind v4, Vitest) dengan penjaga arsitektur & token desain yang dibangkitkan dari mobile.
- Lapisan jaringan + BFF proxy ke Hugging Face, auth email/kata sandi (Supabase REST) dengan cookie `httpOnly`, CSRF, allow-list path.
- Berikutnya: Fase 0 (inventaris + tangkapan referensi) lalu Plan 2 (UI Kit & App Shell).
```

- [ ] **Step 6: Verifikasi akhir & commit**

Run: `cd web && npm run verify && npm run build`
Expected: seluruhnya hijau.

```bash
git add web/scripts/smoke-bff.sh web/README.md docs/PROGRESS.md
git commit -m "docs(web): add smoke test, README and progress note for foundation + core"
```

---

## Self-Review (terhadap spec)

**1. Cakupan spec (Fase 1 & 2):**
- Fase 1 — scaffold, TS strict, ESLint, Tailwind (Task 1); token otomatis + test sinkron + font lokal (Task 3–4); `check-architecture` (Task 2); env tervalidasi + `.env.example` (Task 1, 5). ✔
- Fase 2 — `api-endpoints`, `http-client`, `errors` pesan sama mobile, `url-security-policy` + tes (Task 5–6); BFF + allow-list + batas body + tanpa log (Task 7, 10); auth Supabase REST server-side: masuk, daftar, refresh single-flight, permintaan pemulihan, cookie httpOnly, CSRF (Task 7–10); uji lawan HF (Task 11). ✔
- Header keamanan dasar di `next.config.ts` (Task 1). **CSP penuh ditunda** ke plan landing (butuh nonce); dicatat di bawah.
- **Di luar plan ini (sengaja):** `completePasswordRecovery` (tautan pemulihan → sandi baru) dikerjakan di Plan 4 (UI Auth) karena butuh halaman `/atur-ulang-sandi`; `consent auto-sync` ala `ApiClient` dikerjakan di plan Consent; hapus akun (`auth/me` + re-auth ≤ 5 menit) di Plan 5.h; Google Sign-In ditunda.

**2. Pemindaian placeholder:** tidak ada "TBD/TODO"; satu instruksi koreksi eksplisit di Task 9 Step 3–4 (konstanta `UNAVAILABLE`) — sudah memuat literal akhir yang benar.

**3. Konsistensi tipe:** `AuthSession`/`StoredSession` (Task 8) dipakai identik di Task 9 & 10; `CSRF_HEADER` didefinisikan di Task 6 dan dipertahankan di Task 7; `resolveUpstreamUrl`/`limitBodyStream`/`MAX_BODY_BYTES` (Task 7) dipakai di `proxy.ts` (Task 10); `loadServerEnv().cookieSecure` (Task 5) dipakai di `session.ts`/route (Task 10); `SessionResolution` (Task 8) dipakai di `session.ts` (Task 10).

**Catatan keputusan yang perlu diingat plan berikutnya:**
- Tautan pemulihan sandi mengarah ke `/atur-ulang-sandi`; agar Supabase mengirim tautan ke URL itu, **Redirect URL harus didaftarkan di dashboard Supabase** (saat Plan 4 — untuk `http://localhost:3000/atur-ulang-sandi`; domain kelak).
- Next.js 16 mengganti nama `middleware` menjadi `proxy`; penjaga rute `/app/*` (Plan 4) memakai konvensi terbaru — verifikasi dokumentasi saat dikerjakan.
- Refresh token Supabase dirotasi; permintaan serentak dari browser yang masih membawa cookie lama aman berkat jendela reuse Supabase (± 10 detik) + single-flight server.
