import { describe, it } from 'vitest';
import * as composition from '@/composition/journey';
import * as journeyStorage from '@/data/journey/journey-storage';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

const SOURCES: readonly ReexportSource[] = [
  [
    journeyStorage,
    [
      'clearActiveJourney',
      'clearScreeningDraft',
      'getActiveJourneySnapshot',
      'getServerJourneySnapshot',
      'loadScreeningDraft',
      'readActiveJourney',
      'saveScreeningDraft',
      'subscribeJourneyChanges',
      'writeActiveJourney',
    ],
  ],
];

describe('composition journey', () => {
  it('meneruskan ekspor penyimpanan journey yang sama persis', () => {
    expectSameExports(composition, SOURCES);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, SOURCES);
  });
});
