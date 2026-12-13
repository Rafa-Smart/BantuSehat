import { describe, it } from 'vitest';
import * as composition from '@/composition/home';
import * as repository from '@/data/home/home-dashboard-repository-impl';
import * as healthClient from '@/data/home/health-client';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

const SOURCES: readonly ReexportSource[] = [
  [repository, ['HomeDashboardRepositoryImpl']],
  [healthClient, ['checkServerReadiness']],
];

describe('composition beranda', () => {
  it('meneruskan ekspor data beranda yang sama persis', () => {
    expectSameExports(composition, SOURCES);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, SOURCES);
  });
});
