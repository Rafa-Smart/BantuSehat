import { describe, expect, it } from 'vitest';
import {
  formatClinicalCitation,
  getTriageUrgencyDisplayName,
  parseTriageUrgencyLevel,
  createWelcomeChatMessage,
  type ClinicalCitation,
  type ChatMessage,
} from '@/domain/entities/chat';

describe('chat domain entities', () => {
  describe('parseTriageUrgencyLevel', () => {
    it('parses known urgency levels accurately (case-insensitive)', () => {
      expect(parseTriageUrgencyLevel('unknown')).toBe('unknown');
      expect(parseTriageUrgencyLevel('UNKNOWN')).toBe('unknown');
      expect(parseTriageUrgencyLevel('green')).toBe('green');
      expect(parseTriageUrgencyLevel('Green')).toBe('green');
      expect(parseTriageUrgencyLevel('yellow')).toBe('yellow');
      expect(parseTriageUrgencyLevel('Yellow')).toBe('yellow');
      expect(parseTriageUrgencyLevel('red')).toBe('red');
      expect(parseTriageUrgencyLevel('RED')).toBe('red');
    });

    it('throws FormatException equivalent Error on unrecognized urgency level', () => {
      expect(() => parseTriageUrgencyLevel('invalid')).toThrow('Tingkat urgensi chatbot tidak dikenal.');
    });
  });

  describe('getTriageUrgencyDisplayName', () => {
    it('returns exact Indonesian display names matching Flutter mobile client', () => {
      expect(getTriageUrgencyDisplayName('unknown')).toBe('TINGKAT URGENSI BELUM DINILAI');
      expect(getTriageUrgencyDisplayName('green')).toBe('STABIL (KODE HIJAU)');
      expect(getTriageUrgencyDisplayName('yellow')).toBe('PERLU SEGERA (KODE KUNING)');
      expect(getTriageUrgencyDisplayName('red')).toBe('DARURAT (KODE MERAH)');
    });
  });

  describe('formatClinicalCitation', () => {
    it('formats citation without chapter correctly', () => {
      const citation: ClinicalCitation = {
        sourceTitle: 'KMK No. HK.01.07/MENKES/1186/2022',
        sourceChapter: '',
        pageNumber: 42,
        sourceUrl: 'https://jdih.kemkes.go.id',
      };
      expect(formatClinicalCitation(citation)).toBe('KMK No. HK.01.07/MENKES/1186/2022 (Hal. 42)');
    });

    it('formats citation with chapter correctly', () => {
      const citation: ClinicalCitation = {
        sourceTitle: 'PIONAS BPOM RI',
        sourceChapter: 'Analgesik & Antipiretik',
        pageNumber: 15,
        sourceUrl: 'https://pionas.pom.go.id',
      };
      expect(formatClinicalCitation(citation)).toBe('PIONAS BPOM RI (Analgesik & Antipiretik, Hal. 15)');
    });
  });

  describe('createWelcomeChatMessage', () => {
    it('creates an AI welcome message with unique ID and proper timestamp', () => {
      const msg: ChatMessage = createWelcomeChatMessage();
      expect(msg.id).toMatch(/^welcome-/);
      expect(msg.sender).toBe('ai');
      expect(msg.urgency).toBe('unknown');
      expect(msg.isEmergency).toBe(false);
      expect(msg.isError).toBe(false);
      expect(msg.text).toContain('Halo!');
      expect(msg.text).toContain('BantuSehat');
      expect(msg.citations).toEqual([]);
      expect(msg.timestamp).toBeInstanceOf(Date);
    });
  });
});
