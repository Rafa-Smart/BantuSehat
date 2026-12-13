import { describe, it } from 'vitest';
import * as composition from '@/composition/screening';
import * as repository from '@/data/screening/screening-repository-impl';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

const SOURCES: readonly ReexportSource[] = [
  [repository, ['ScreeningRepositoryImpl']],
];

describe('composition skrining', () => {
  it('meneruskan ekspor data skrining yang sama persis', () => {
    expectSameExports(composition, SOURCES);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, SOURCES);
  });
});
