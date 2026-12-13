import { describe, it } from 'vitest';
import * as composition from '@/composition/handshake';
import * as repository from '@/data/handshake/handshake-repository-impl';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

const SOURCES: readonly ReexportSource[] = [
  [repository, ['HandshakeRepositoryImpl']],
];

describe('composition handshake', () => {
  it('meneruskan ekspor data handshake yang sama persis', () => {
    expectSameExports(composition, SOURCES);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, SOURCES);
  });
});
