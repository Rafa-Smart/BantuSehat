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
