import { describe, expect, it } from 'vitest';
import { parseChatConversationListResponse } from '@/data/chat/chat-mappers';
import { loadParityCases } from './parity-fixtures';

function run(input: unknown): unknown {
  try {
    return parseChatConversationListResponse(input);
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

describe('parity: chat_history_list', () => {
  for (const c of loadParityCases('chat_history_list')) {
    it(`${c.file}: ${c.description}`, () => {
      expect(run(c.input)).toEqual(c.expected);
    });
  }
});
