import { describe, expect, it } from 'vitest';
import {
  mapClinicalCitation,
  parseClinicalChatResponse,
  parseClinicalChatHistoryResponse,
} from '@/data/chat/chat-mappers';

describe('chat data mappers & contract validation', () => {
  describe('mapClinicalCitation', () => {
    it('maps valid raw citation object to ClinicalCitation entity', () => {
      const raw = {
        source_title: 'KMK No. 1186/2022',
        source_chapter: 'ISPA',
        page_number: 104,
        source_url: 'https://jdih.kemkes.go.id',
      };
      const citation = mapClinicalCitation(raw);
      expect(citation.sourceTitle).toBe('KMK No. 1186/2022');
      expect(citation.sourceChapter).toBe('ISPA');
      expect(citation.pageNumber).toBe(104);
      expect(citation.sourceUrl).toBe('https://jdih.kemkes.go.id');
    });

    it('rejects invalid or missing citation fields', () => {
      expect(() => mapClinicalCitation(null)).toThrow('Format rujukan klinis tidak valid.');
      expect(() => mapClinicalCitation({ source_title: '' })).toThrow('Format rujukan klinis tidak valid.');
      expect(() => mapClinicalCitation({
        source_title: 'Valid',
        source_chapter: 'Bab 1',
        page_number: -1,
        source_url: 'https://kemkes.go.id',
      })).toThrow('Format rujukan klinis tidak valid.');
    });
  });

  describe('parseClinicalChatResponse', () => {
    it('parses valid non-emergency green chat response', () => {
      const payload = {
        reply: 'Istirahat yang cukup dan minum air putih.',
        urgency: 'green',
        is_emergency: false,
        consultation_id: 'c-101',
        conversation_persisted: true,
        emergency_instruction: null,
        citations: [
          {
            source_title: 'KMK 1186',
            source_chapter: 'Demam',
            page_number: 12,
            source_url: 'https://jdih.kemkes.go.id',
          },
        ],
      };

      const now = new Date('2026-11-22T10:00:00Z');
      const msg = parseClinicalChatResponse(payload, now);

      expect(msg.sender).toBe('ai');
      expect(msg.text).toBe(payload.reply);
      expect(msg.urgency).toBe('green');
      expect(msg.isEmergency).toBe(false);
      expect(msg.consultationId).toBe('c-101');
      expect(msg.conversationPersisted).toBe(true);
      expect(msg.citations).toHaveLength(1);
      expect(msg.citations[0]?.sourceTitle).toBe('KMK 1186');
      expect(msg.timestamp).toEqual(now);
    });

    it('parses valid emergency red chat response with instruction', () => {
      const payload = {
        reply: 'Nyeri dada hebat menjalar ke lengan kiri.',
        urgency: 'red',
        is_emergency: true,
        consultation_id: 'c-999',
        conversation_persisted: true,
        emergency_instruction: 'Segera ke IGD terdekat atau hubungi 119.',
        citations: [],
      };

      const msg = parseClinicalChatResponse(payload);
      expect(msg.urgency).toBe('red');
      expect(msg.isEmergency).toBe(true);
      expect(msg.emergencyInstruction).toBe('Segera ke IGD terdekat atau hubungi 119.');
    });

    it('enforces consistency: red urgency MUST match is_emergency: true', () => {
      const payload = {
        reply: 'Teks balasan',
        urgency: 'red',
        is_emergency: false, // inconsistent!
        consultation_id: 'c-1',
        conversation_persisted: true,
        emergency_instruction: null,
        citations: [],
      };

      expect(() => parseClinicalChatResponse(payload)).toThrow('Status triase chatbot tidak konsisten.');
    });

    it('enforces consistency: emergency response MUST have non-empty emergency_instruction', () => {
      const payload = {
        reply: 'Teks balasan',
        urgency: 'red',
        is_emergency: true,
        consultation_id: 'c-1',
        conversation_persisted: true,
        emergency_instruction: '', // empty instruction!
        citations: [],
      };

      expect(() => parseClinicalChatResponse(payload)).toThrow('Status triase chatbot tidak konsisten.');
    });

    it('enforces consistency: persisted conversation MUST have consultation_id', () => {
      const payload = {
        reply: 'Teks balasan',
        urgency: 'green',
        is_emergency: false,
        consultation_id: null,
        conversation_persisted: true, // inconsistent!
        emergency_instruction: null,
        citations: [],
      };

      expect(() => parseClinicalChatResponse(payload)).toThrow('Status triase chatbot tidak konsisten.');
    });
  });

  describe('parseClinicalChatHistoryResponse', () => {
    it('returns null if consultation_id is null and messages is empty', () => {
      const payload = {
        consultation_id: null,
        messages: [],
      };
      expect(parseClinicalChatHistoryResponse(payload)).toBeNull();
    });

    it('parses valid chat history response with messages and citations', () => {
      const payload = {
        consultation_id: 'c-hist-1',
        urgency: 'yellow',
        is_emergency: false,
        emergency_instruction: null,
        messages: [
          {
            id: 'm-1',
            sender: 'user',
            message_text: 'Saya pusing 2 hari',
            created_at: '2026-11-22T08:00:00Z',
            citations: [],
          },
          {
            id: 'm-2',
            sender: 'ai',
            message_text: 'Baik, apakah ada mual?',
            created_at: '2026-11-22T08:00:05Z',
            follow_up_questions: [{ id: 'mual', question: 'Apakah ada mual?', options: ['Ya', 'Tidak'], allow_custom: false, input_type: 'single' }],
            suggested_actions: [],
            deepen_round: 1,
            citations: [
              {
                source_title: 'KMK 1186',
                source_chapter: 'Sefalgia',
                page_number: 88,
                source_url: 'https://jdih.kemkes.go.id',
              },
            ],
          },
        ],
      };

      const history = parseClinicalChatHistoryResponse(payload);
      expect(history).not.toBeNull();
      expect(history!.consultationId).toBe('c-hist-1');
      expect(history!.urgency).toBe('yellow');
      expect(history!.isEmergency).toBe(false);
      expect(history!.messages).toHaveLength(2);
      expect(history!.messages[1]?.followUpQuestions?.[0]?.question).toBe('Apakah ada mual?');
      expect(history!.messages[1]?.deepenRound).toBe(1);
      expect(history!.messages[0]?.sender).toBe('user');
      expect(history!.messages[0]?.text).toBe('Saya pusing 2 hari');
      expect(history!.messages[1]?.sender).toBe('ai');
      expect(history!.messages[1]?.citations).toHaveLength(1);
    });

    it('rejects history with inconsistent emergency state', () => {
      const payload = {
        consultation_id: 'c-1',
        urgency: 'red',
        is_emergency: false, // inconsistent!
        emergency_instruction: null,
        messages: [],
      };
      expect(() => parseClinicalChatHistoryResponse(payload)).toThrow('Status darurat pada riwayat tidak konsisten.');
    });
  });
});
