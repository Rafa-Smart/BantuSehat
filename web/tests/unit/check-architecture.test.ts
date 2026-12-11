import { describe, expect, it } from 'vitest';
import {
  checkArchitecture,
  findViolations,
  measureFunctionLengths,
  ratchetProblems,
} from '../../scripts/check-architecture.mjs';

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

  it('menolak akses localStorage atau sessionStorage langsung di presentation dan domain', () => {
    const files = [
      file('src/domain/entities/a.ts', 'localStorage.getItem("k");'),
      file('src/presentation/chat/b.tsx', 'sessionStorage.setItem("k", "v");'),
      file('src/data/reminders/local-reminder-store.ts', 'localStorage.getItem("k");'),
    ];
    expect(findViolations(files, {})).toHaveLength(2);
  });

  it('menolak directive use client langsung di src/app', () => {
    const files = [
      file('src/app/periksa/page.tsx', "'use client';\nexport default function P() { return null; }"),
      file('src/app/login/page.tsx', "import { V } from '@/presentation/auth/login-redirect-view';"),
    ];
    expect(findViolations(files, {})).toHaveLength(1);
  });

  it('menolak getSnapshot inline uncached di useSyncExternalStore presentation', () => {
    const files = [
      file(
        'src/presentation/journey/bad.tsx',
        'const j = useSyncExternalStore(sub, () => readActiveJourney(), () => null);',
      ),
      file(
        'src/presentation/journey/ok.tsx',
        'const j = useSyncExternalStore(sub, getCachedSnapshot, getServerSnapshot);',
      ),
    ];
    expect(findViolations(files, {})).toHaveLength(1);
  });
});

const EMPTY_ALLOWLIST = { IMPORT_ALLOWLIST: {}, FUNCTION_LENGTH_ALLOWLIST: {}, FILE_LENGTH_ALLOWLIST: {} };
const check = (...files: Array<{ path: string; content: string }>) => checkArchitecture(files, {}, EMPTY_ALLOWLIST);
const functionOfLines = (name: string, lines: number) =>
  [`function ${name}() {`, ...Array.from({ length: lines - 2 }, () => '  x();'), '}'].join('\n');
const fileOfLines = (lines: number) => `${Array.from({ length: lines }, (_, i) => `const v${i} = ${i};`).join('\n')}\n`;

describe('check-architecture: aturan lapisan (ratchet)', () => {
  it('menolak presentation yang mengimpor @/data lewat alias', () => {
    const result = check(file('src/presentation/x.tsx', "import { a } from '@/data/a';"));
    expect(result).toHaveLength(1);
    expect(result[0]).toContain('src/presentation/x.tsx');
    expect(result[0]).toContain('@/data/a');
  });

  it('menolak presentation yang mengimpor data lewat path relatif', () => {
    expect(check(file('src/presentation/a/b.tsx', "import { a } from '../../data/a';"))).toHaveLength(1);
    expect(check(file('src/presentation/x.tsx', "import { a } from '../data/a';"))).toHaveLength(1);
  });

  it('menerima presentation yang mengimpor composition, domain, core, dan presentation', () => {
    const files = [
      file(
        'src/presentation/x.tsx',
        [
          "import { a } from '@/composition/a';",
          "import { b } from '@/domain/b';",
          "import { c } from '@/core/c';",
          "import { d } from '@/presentation/d';",
          "import { e } from './e';",
        ].join('\n'),
      ),
    ];
    expect(check(...files)).toEqual([]);
  });

  it('menolak app yang mengimpor @/data', () => {
    expect(check(file('src/app/p/page.tsx', "import { a } from '@/data/a';"))).toHaveLength(1);
  });

  it('menolak composition yang mengimpor presentation atau app', () => {
    expect(check(file('src/composition/a.ts', "import { x } from '@/presentation/x';"))).toHaveLength(1);
    expect(check(file('src/composition/b.ts', "import { x } from '@/app/x';"))).toHaveLength(1);
  });

  it('menerima composition yang mengimpor data, domain, dan core', () => {
    const content = ["import { a } from '@/data/a';", "import { b } from '@/domain/b';", "import { c } from '@/core/c';"];
    expect(check(file('src/composition/a.ts', content.join('\n')))).toEqual([]);
  });

  it('menolak data yang mengimpor composition', () => {
    expect(check(file('src/data/a.ts', "import { x } from '@/composition/x';"))).toHaveLength(1);
  });

  it('menolak core yang mengimpor data, presentation, app, atau composition', () => {
    expect(check(file('src/core/a.ts', "import { x } from '@/data/a';"))).toHaveLength(1);
    expect(check(file('src/core/b.ts', "import { x } from '@/presentation/x';"))).toHaveLength(1);
    expect(check(file('src/core/c.ts', "import { x } from '@/app/x';"))).toHaveLength(1);
    expect(check(file('src/core/d.ts', "import { x } from '@/composition/x';"))).toHaveLength(1);
  });

  it('menolak domain yang mengimpor core atau composition', () => {
    expect(check(file('src/domain/a.ts', "import { x } from '@/core/x';"))).toHaveLength(1);
    expect(check(file('src/domain/b.ts', "import { x } from '@/composition/x';"))).toHaveLength(1);
  });

  it('tidak melaporkan ganda pelanggaran yang sudah ditangkap aturan lama', () => {
    expect(check(file('src/domain/a.ts', "import { x } from '@/data/x';"))).toHaveLength(1);
    expect(check(file('src/domain/a/b.ts', "import { x } from '../../core/x';"))).toHaveLength(1);
    expect(check(file('src/data/a.ts', "import { x } from '@/presentation/x';"))).toHaveLength(1);
  });

  it('menerima impor lapisan terlarang yang tercatat di allowlist', () => {
    const files = [file('src/presentation/x.tsx', "import { a } from '@/data/a';")];
    const allowlist = { ...EMPTY_ALLOWLIST, IMPORT_ALLOWLIST: { 'src/presentation/x.tsx': ['@/data/a'] } };
    expect(checkArchitecture(files, {}, allowlist)).toEqual([]);
  });
});

describe('check-architecture: panjang fungsi dan file', () => {
  it('mengukur fungsi dari baris awal sampai akhir node', () => {
    const content = [
      '// komentar',
      'export function luar() {',
      '  const dalam = () => {',
      '    return 1;',
      '  };',
      '  return dalam();',
      '}',
      'class Kelas {',
      '  metode() {',
      '    return 2;',
      '  }',
      '}',
      'const ekspresi = function () {',
      '  return 3;',
      '};',
      'call(() => 4);',
    ].join('\n');
    expect(measureFunctionLengths('src/a.ts', content)).toEqual([
      { key: 'src/a.ts::luar', lines: 6 },
      { key: 'src/a.ts::dalam', lines: 3 },
      { key: 'src/a.ts::Kelas.metode', lines: 3 },
      { key: 'src/a.ts::ekspresi', lines: 3 },
      { key: 'src/a.ts::<anonymous>', lines: 1 },
    ]);
  });

  it('memberi akhiran #n untuk nama ganda dalam satu file', () => {
    const content = ['call(() => 1);', 'call(() => 2);', 'call(() => 3);'].join('\n');
    expect(measureFunctionLengths('src/a.tsx', content).map((m: { key: string }) => m.key)).toEqual([
      'src/a.tsx::<anonymous>',
      'src/a.tsx::<anonymous>#2',
      'src/a.tsx::<anonymous>#3',
    ]);
  });

  it('mengurai berkas .tsx sebagai TSX', () => {
    const content = 'export const View = () => {\n  return <div>{1}</div>;\n};';
    expect(measureFunctionLengths('src/presentation/v.tsx', content)).toEqual([
      { key: 'src/presentation/v.tsx::View', lines: 3 },
    ]);
  });

  it('menolak fungsi 151 baris dan menerima fungsi 150 baris', () => {
    const result = check(file('src/domain/a.ts', functionOfLines('panjang', 151)));
    expect(result).toHaveLength(1);
    expect(result[0]).toContain('src/domain/a.ts::panjang');
    expect(check(file('src/domain/a.ts', functionOfLines('pas', 150)))).toEqual([]);
  });

  it('menolak file 401 baris dan menerima file 400 baris', () => {
    const result = check(file('src/domain/a.ts', fileOfLines(401)));
    expect(result).toHaveLength(1);
    expect(result[0]).toContain('src/domain/a.ts');
    expect(check(file('src/domain/a.ts', fileOfLines(400)))).toEqual([]);
    expect(check(file('src/domain/a.ts', fileOfLines(400).trimEnd()))).toEqual([]);
  });
});

describe('check-architecture: ratchetProblems', () => {
  it('tidak ada problem bila ukuran sama dengan allowlist', () => {
    expect(ratchetProblems({ 'src/a.ts::f': 200 }, { 'src/a.ts::f': 200 })).toEqual([]);
    expect(ratchetProblems({ 'src/a.tsx': ['@/data/a'] }, { 'src/a.tsx': ['@/data/a'] })).toEqual([]);
  });

  it('melaporkan entri yang bertambah panjang', () => {
    const result = ratchetProblems({ 'src/a.ts::f': 201 }, { 'src/a.ts::f': 200 });
    expect(result).toHaveLength(1);
    expect(result[0]).toContain('src/a.ts::f');
  });

  it('melaporkan entri baru', () => {
    expect(ratchetProblems({ 'src/a.ts::f': 160 }, {})).toHaveLength(1);
    expect(ratchetProblems({ 'src/a.tsx': ['@/data/a', '@/data/b'] }, { 'src/a.tsx': ['@/data/a'] })).toHaveLength(1);
  });

  it('melaporkan entri stale', () => {
    expect(ratchetProblems({}, { 'src/a.ts::f': 200 })).toEqual([
      'hapus entri src/a.ts::f dari architecture-allowlist.mjs',
    ]);
    expect(ratchetProblems({}, { 'src/a.tsx': ['@/data/a'] })).toEqual([
      'hapus entri src/a.tsx dari architecture-allowlist.mjs',
    ]);
    expect(ratchetProblems({ 'src/a.tsx': ['@/data/a'] }, { 'src/a.tsx': ['@/data/a', '@/data/b'] })).toHaveLength(1);
  });
});

describe('check-architecture: penamaan constructor, accessor, dan properti', () => {
  const body = (lines: number) => Array.from({ length: lines - 2 }, () => '    x();').join('\n');
  const keysOver150 = (path: string, content: string) =>
    measureFunctionLengths(path, content)
      .filter((m: { lines: number }) => m.lines > 150)
      .map((m: { key: string }) => m.key);

  it('melaporkan method objek literal, constructor, getter, dan arrow field kelas di atas 150 baris', () => {
    const content = [
      'const obj = {',
      `  metode() {\n${body(151)}\n  },`,
      `  get nilai() {\n${body(151)}\n  },`,
      `  set nilai(v) {\n${body(151)}\n  },`,
      `  panah: () => {\n${body(151)}\n  },`,
      '};',
      'class Kelas {',
      `  constructor() {\n${body(151)}\n  }`,
      `  get ukuran() {\n${body(151)}\n  }`,
      `  set ukuran(v) {\n${body(151)}\n  }`,
      `  field = () => {\n${body(151)}\n  };`,
      '}',
    ].join('\n');
    expect(keysOver150('src/a.ts', content)).toEqual([
      'src/a.ts::metode',
      'src/a.ts::get nilai',
      'src/a.ts::set nilai',
      'src/a.ts::panah',
      'src/a.ts::Kelas.constructor',
      'src/a.ts::Kelas.get ukuran',
      'src/a.ts::Kelas.set ukuran',
      'src/a.ts::Kelas.field',
    ]);
  });

  it('melaporkan constructor panjang lewat gate', () => {
    const result = check(file('src/domain/a.ts', `class K {\n  constructor() {\n${body(151)}\n  }\n}`));
    expect(result.some((p: string) => p.includes('src/domain/a.ts::K.constructor'))).toBe(true);
  });
});
