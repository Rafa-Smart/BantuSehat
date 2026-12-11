import { describe, expect, it } from 'vitest';
import { mapChatSuggestedAction } from '@/data/chat/chat-mappers';
import { loadParityCases } from './parity-fixtures';

// Bentuk paritas: objek entity web tanpa field undefined (sama dengan JSON).
function toParityJson(value: unknown): unknown {
  return value === null ? null : JSON.parse(JSON.stringify(value));
}

describe('parity: chat_actions', () => {
  for (const c of loadParityCases('chat_actions')) {
    it(`${c.file}: ${c.description}`, () => {
      expect(toParityJson(mapChatSuggestedAction(c.input))).toEqual(c.expected);
    });
  }
});
