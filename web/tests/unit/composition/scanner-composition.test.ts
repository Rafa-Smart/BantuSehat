import { describe, it } from 'vitest';
import * as composition from '@/composition/scanner';
import * as repository from '@/data/scanner/scanner-repository-impl';
import * as handoff from '@/data/scanner/scan-chat-handoff';
import * as profilePreference from '@/data/scanner/scan-profile-preference-storage';
import * as legacyMappers from '@/data/scanner/scanner-mappers';
import * as historyParsers from '@/domain/scanner/scan-history-parsers';
import * as labParser from '@/domain/scanner/lab-scan-parser';
import * as skinParser from '@/domain/scanner/skin-scan-parser';
import * as woundParser from '@/domain/scanner/wound-scan-parser';
import * as domainHandoff from '@/domain/scanner/scan-chat-handoff';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

const SOURCES: readonly ReexportSource[] = [
  [repository, ['ScannerRepositoryImpl']],
  [
    profilePreference,
    ['readScanProfilePreference', 'subscribeScanProfilePreference', 'writeScanProfilePreference'],
  ],
  [
    handoff,
    [
      'buildEarlyDetectionChatHandoff',
      'buildLabChatHandoff',
      'buildSkinChatHandoff',
      'buildWoundChatHandoff',
      'consumeScanChatHandoff',
      'writeScanChatHandoff',
    ],
  ],
];

const MAPPER_SOURCES: readonly ReexportSource[] = [
  [historyParsers, ['parseSkinScanHistory', 'parseWoundScanHistory']],
  [labParser, ['parseLabScanResponse']],
  [skinParser, ['parseSkinScanResponse']],
  [woundParser, ['parseWoundScanResponse']],
];

describe('composition scanner', () => {
  it('meneruskan ekspor data scanner yang sama persis', () => {
    expectSameExports(composition, SOURCES);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, SOURCES);
  });

  it('data/scanner/scanner-mappers me-re-export parser domain dengan set ekspor lama', () => {
    expectSameExports(legacyMappers, MAPPER_SOURCES);
    expectOnlyExports(legacyMappers, MAPPER_SOURCES);
  });

  it('parser domain tidak membocorkan helper selain ekspor lama', () => {
    for (const source of MAPPER_SOURCES) expectOnlyExports(source[0], [source]);
  });

  it('builder handoff murni diteruskan dari domain dengan identitas sama', () => {
    const names = ['buildEarlyDetectionChatHandoff', 'buildLabChatHandoff', 'buildSkinChatHandoff', 'buildWoundChatHandoff'];
    expectSameExports(handoff, [[domainHandoff, names]]);
    expectSameExports(composition, [[domainHandoff, names]]);
    expectOnlyExports(domainHandoff, [[domainHandoff, names]]);
    expectOnlyExports(handoff, [[handoff, [...names, 'consumeScanChatHandoff', 'writeScanChatHandoff']]]);
  });
});
