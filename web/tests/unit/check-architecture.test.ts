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
