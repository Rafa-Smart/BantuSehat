import { describe, it } from 'vitest';
import * as composition from '@/composition/chat';
import * as repository from '@/data/chat/chat-repository-impl';
import * as resultContextStore from '@/data/chat/chat-result-context-store';
import * as legacyMappers from '@/data/chat/chat-mappers';
import * as mappers from '@/domain/chat/chat-mappers';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

const SOURCES: readonly ReexportSource[] = [
  [repository, ['ChatRepositoryImpl']],
  [resultContextStore, ['consumeChatResultContext', 'writeChatResultContext']],
];

const MAPPER_SOURCES: readonly ReexportSource[] = [
  [
    mappers,
    [
      'mapChatSuggestedAction',
      'mapClinicalCitation',
      'mapFollowUpQuestion',
      'mapThinkingStep',
      'parseChatConversationListResponse',
      'parseClinicalChatHistoryResponse',
      'parseClinicalChatResponse',
    ],
  ],
];

describe('composition chat', () => {
  it('meneruskan kelas repositori chat yang sama persis', () => {
    expectSameExports(composition, SOURCES);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, SOURCES);
  });

  it('data/chat/chat-mappers me-re-export mapper domain dengan set ekspor lama', () => {
    expectSameExports(legacyMappers, MAPPER_SOURCES);
    expectOnlyExports(legacyMappers, MAPPER_SOURCES);
    expectOnlyExports(mappers, MAPPER_SOURCES);
  });
});
