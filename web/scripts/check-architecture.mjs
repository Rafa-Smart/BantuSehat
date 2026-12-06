// Menegakkan arah dependensi Clean Architecture + batas paket Ponytail.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// lottie-react renders the onboarding animation; native DOM code would duplicate its player.
// Daily renders the authorized 1:1 consultation inside the web application.
export const RUNTIME_ALLOWLIST = ['next', 'react', 'react-dom', 'leaflet', 'lottie-react', '@daily-co/daily-js', 'qrcode'];

const IMPORT_RE = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;
const FETCH_RE = /\bfetch\s*\(/;
const STORAGE_RE = /\b(?:localStorage|sessionStorage)\b/;
const UNSAFE_SYNC_SNAPSHOT_RE = /useSyncExternalStore\s*\([^,]+,\s*\(\s*\)\s*=>\s*(?:(?:\(\s*)?[\{\[]|(?:JSON\.parse|(?:read|load|parse)[A-Za-z0-9_]*)\s*\()/;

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
    if ((layer === 'domain' || layer === 'presentation') && STORAGE_RE.test(content)) {
      out.push(`${path}: ${layer} tidak boleh mengakses localStorage/sessionStorage langsung (gunakan @/data/*)`);
    }
    if (layer === 'presentation' && UNSAFE_SYNC_SNAPSHOT_RE.test(content)) {
      out.push(`${path}: useSyncExternalStore harus memakai fungsi snapshot ter-cache (bukan inline factory / read* uncached)`);
    }
    if (layer === 'app' && /(?:^|\n)\s*['"]use client['"]/.test(content)) {
      out.push(`${path}: rute Next.js App Router harus tetap Server Component (pindahkan 'use client' ke presentation/)`);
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
  if (!existsSync(dir)) return acc;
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
