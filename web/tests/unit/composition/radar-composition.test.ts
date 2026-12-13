import { describe, it } from 'vitest';
import * as composition from '@/composition/radar';
import * as repository from '@/data/radar/radar-repository-impl';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

const SOURCES: readonly ReexportSource[] = [
  [repository, ['RadarRepositoryImpl']],
];

describe('composition radar', () => {
  it('meneruskan ekspor data radar yang sama persis', () => {
    expectSameExports(composition, SOURCES);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, SOURCES);
  });
});
