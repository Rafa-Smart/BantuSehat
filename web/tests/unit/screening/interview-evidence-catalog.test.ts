import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { interviewEvidence } from '@/presentation/screening/evidence/interview-evidence-catalog';

it('mencakup setiap modul bawaan beserta versi dan rujukan HTTPS', () => {
  const directory = new URL('../../../../backend/app/domain/screening/modules/', import.meta.url);
  const files = readdirSync(directory).filter((name) => name.endsWith('.json'));
  const modules = files.map((file) => JSON.parse(readFileSync(new URL(file, directory), 'utf-8')) as { id: string; title: string; version: string });
  expect(Object.keys(interviewEvidence).sort()).toEqual(modules.map((bundledModule) => bundledModule.id).sort());

  for (const bundledModule of modules) {
    const evidence = interviewEvidence[bundledModule.id];
    expect(evidence?.version, bundledModule.id).toBe(bundledModule.version);
    expect(evidence?.sources.length, bundledModule.id).toBeGreaterThan(0);
    expect(evidence?.sources.every((source) => new URL(source.href).protocol === 'https:')).toBe(true);
  }

  const mobileAsset = new URL('../../../../mobile/assets/evidence/interview-evidence.json', import.meta.url);
  expect(JSON.parse(readFileSync(mobileAsset, 'utf-8')), 'Jalankan npm run evidence:sync dari web').toEqual(
    Object.fromEntries(modules.map(({ id, title }) => [id, { title, ...interviewEvidence[id] }])),
  );
});
