// Menegakkan arah dependensi Clean Architecture + batas paket Ponytail.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// lottie-react renders the onboarding animation; native DOM code would duplicate its player.
// Daily renders the authorized 1:1 consultation inside the web application.
export const RUNTIME_ALLOWLIST = ['next', 'react', 'react-dom', 'leaflet', 'lottie-react', '@daily-co/daily-js', 'qrcode', 'jsqr'];

const IMPORT_RE = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;
const FETCH_RE = /\bfetch\s*\(/;
const STORAGE_RE = /\b(?:localStorage|sessionStorage)\b/;
const UNSAFE_SYNC_SNAPSHOT_RE = /useSyncExternalStore\s*\([^,]+,\s*\(\s*\)\s*=>\s*(?:(?:\(\s*)?[\{\[]|(?:JSON\.parse|(?:read|load|parse)[A-Za-z0-9_]*)\s*\()/;

export const MAX_FUNCTION_LINES = 150;
export const MAX_FILE_LINES = 400;

function layerOf(path) {
  const match = /^src\/(domain|data|presentation|core|app|composition)\//.exec(path);
  return match ? match[1] : null;
}

// Aturan lapisan baru (ratchet): lapisan asal -> lapisan tujuan yang terlarang.
const FORBIDDEN_LAYER_IMPORTS = {
  presentation: ['data'],
  app: ['data'],
  composition: ['presentation', 'app'],
  data: ['presentation', 'app', 'composition'],
  domain: ['composition', 'core'],
  core: ['data', 'presentation', 'app', 'composition'],
};

function targetLayerOf(path, spec) {
  const alias = /^@\/([^/]+)(?:\/|$)/.exec(spec);
  if (alias) return alias[1];
  if (!spec.startsWith('.')) return null;
  const resolved = posix.normalize(posix.join(posix.dirname(path), spec));
  const match = /^src\/([^/]+)(?:\/|$)/.exec(resolved);
  return match ? match[1] : null;
}

// Pelanggaran yang sudah dilaporkan absolut oleh findViolations tidak dihitung ulang di ratchet.
function coveredByAbsoluteRule(layer, spec) {
  if (layer === 'domain') return /^@\/(data|presentation|app)(\/|$)/.test(spec) || spec.startsWith('.');
  if (layer === 'data') return /^@\/(presentation|app)(\/|$)/.test(spec);
  return false;
}

export function findLayerImports(files) {
  const out = {};
  for (const { path, content } of files) {
    const layer = layerOf(path);
    const forbidden = FORBIDDEN_LAYER_IMPORTS[layer];
    if (!forbidden) continue;
    for (const match of content.matchAll(IMPORT_RE)) {
      const spec = match[1];
      if (!forbidden.includes(targetLayerOf(path, spec)) || coveredByAbsoluteRule(layer, spec)) continue;
      out[path] ??= [];
      if (!out[path].includes(spec)) out[path].push(spec);
    }
  }
  return out;
}

function propertyName(name) {
  return ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isPrivateIdentifier(name) ? name.text : name.getText();
}

// Nama anggota kelas diberi awalan `Kelas.`; anggota objek literal memakai nama polos.
function memberName(owner, name) {
  return ts.isClassLike(owner) ? `${owner.name?.text ?? '<anonymous>'}.${name}` : name;
}

function functionName(node) {
  if (ts.isFunctionDeclaration(node)) return node.name?.text ?? '<anonymous>';
  if (ts.isConstructorDeclaration(node)) return memberName(node.parent, 'constructor');
  if (ts.isMethodDeclaration(node)) return memberName(node.parent, propertyName(node.name));
  if (ts.isGetAccessorDeclaration(node)) return memberName(node.parent, `get ${propertyName(node.name)}`);
  if (ts.isSetAccessorDeclaration(node)) return memberName(node.parent, `set ${propertyName(node.name)}`);
  const parent = node.parent;
  if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) return parent.name.text;
  if (
    (ts.isPropertyDeclaration(parent) || ts.isPropertyAssignment(parent)) &&
    parent.initializer === node &&
    (ts.isIdentifier(parent.name) || ts.isStringLiteral(parent.name))
  ) {
    return memberName(parent.parent, parent.name.text);
  }
  if (ts.isFunctionExpression(node) && node.name) return node.name.text;
  return '<anonymous>';
}

export function measureFunctionLengths(path, content) {
  const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, kind);
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line;
  const seen = new Map();
  const out = [];
  const visit = (node) => {
    if (
      ts.isFunctionDeclaration(node) ||
      ts.isArrowFunction(node) ||
      ts.isFunctionExpression(node) ||
      ts.isMethodDeclaration(node) ||
      ts.isConstructorDeclaration(node) ||
      ts.isGetAccessorDeclaration(node) ||
      ts.isSetAccessorDeclaration(node)
    ) {
      const base = `${path}::${functionName(node)}`;
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      out.push({ key: count === 1 ? base : `${base}#${count}`, lines: lineOf(node.end) - lineOf(node.getStart(sf)) + 1 });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

// Jumlah baris konten; newline penutup tidak dihitung sebagai baris tambahan.
export function countFileLines(content) {
  if (content === '') return 0;
  const lines = content.split('\n').length;
  return content.endsWith('\n') ? lines - 1 : lines;
}

export function measureRatchet(files) {
  const functions = {};
  const fileLengths = {};
  for (const { path, content } of files) {
    for (const { key, lines } of measureFunctionLengths(path, content)) {
      if (lines > MAX_FUNCTION_LINES) functions[key] = lines;
    }
    const lines = countFileLines(content);
    if (lines > MAX_FILE_LINES) fileLengths[path] = lines;
  }
  return { imports: findLayerImports(files), functions, files: fileLengths };
}

const stale = (key) => `hapus entri ${key} dari architecture-allowlist.mjs`;

export function ratchetProblems(current, allowlist) {
  const out = [];
  for (const [key, value] of Object.entries(current)) {
    const allowed = allowlist[key];
    if (Array.isArray(value)) {
      for (const spec of value) {
        if (!allowed?.includes(spec)) {
          out.push(`${key}: impor lapisan terlarang "${spec}" (tidak tercatat di architecture-allowlist.mjs)`);
        }
      }
    } else if (allowed === undefined) {
      out.push(`${key}: ${value} baris melewati batas (tidak tercatat di architecture-allowlist.mjs)`);
    } else if (value > allowed) {
      out.push(`${key}: ${value} baris, bertambah dari ${allowed} baris di architecture-allowlist.mjs`);
    }
  }
  for (const [key, allowed] of Object.entries(allowlist)) {
    const value = current[key];
    if (value === undefined) out.push(stale(key));
    else if (Array.isArray(allowed)) {
      for (const spec of allowed) if (!value.includes(spec)) out.push(stale(`${key} "${spec}"`));
    }
  }
  return out;
}

export function checkArchitecture(files, pkg, allowlist) {
  const current = measureRatchet(files);
  return [
    ...findViolations(files, pkg),
    ...ratchetProblems(current.imports, allowlist.IMPORT_ALLOWLIST),
    ...ratchetProblems(current.functions, allowlist.FUNCTION_LENGTH_ALLOWLIST),
    ...ratchetProblems(current.files, allowlist.FILE_LENGTH_ALLOWLIST),
  ];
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

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const files = walk(join(root, 'src')).map((full) => ({
    path: relative(root, full).split('\\').join('/'),
    content: readFileSync(full, 'utf8'),
  }));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const allowlist = await import('./architecture-allowlist.mjs');
  const violations = checkArchitecture(files, pkg, allowlist);
  if (violations.length > 0) {
    console.error(violations.join('\n'));
    return 1;
  }
  console.log(`Arsitektur OK (${files.length} berkas diperiksa).`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await main());
