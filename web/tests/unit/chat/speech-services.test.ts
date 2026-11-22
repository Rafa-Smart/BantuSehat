import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  plainTextForSpeech,
  plainTextForCopy,
  isSpeechSynthesisSupported,
  speakText,
} from '@/presentation/chat/speech-synthesis';
import { isSpeechRecognitionSupported } from '@/presentation/chat/speech-recognition';

describe('Speech & Text helper services', () => {
  describe('plainTextForSpeech', () => {
    it('strips markdown links leaving text', () => {
      const input = 'Lihat panduan di [KMK 1186](https://jdih.kemkes.go.id) untuk detail.';
      expect(plainTextForSpeech(input)).toBe('Lihat panduan di KMK 1186 untuk detail.');
    });

    it('strips bold, italic, code markers, headers, and bullet symbols', () => {
      const input = '### Judul\n**Penting:** Minum *parasetamol* `500mg`.\n- Istirahat';
      const output = plainTextForSpeech(input);
      expect(output).not.toContain('*');
      expect(output).not.toContain('`');
      expect(output).not.toContain('#');
      expect(output).not.toContain('-');
      expect(output).toContain('Judul Penting: Minum parasetamol 500mg . Istirahat');
    });
  });

  describe('plainTextForCopy', () => {
    it('strips markdown headers and emphasis for clean clipboard copy', () => {
      const input = '## Anjuran Dokter\n**Parasetamol** 500mg *3x sehari* setelah makan.';
      expect(plainTextForCopy(input)).toBe('Anjuran Dokter\nParasetamol 500mg 3x sehari setelah makan.');
    });
  });

  describe('isSpeechRecognitionSupported & isSpeechSynthesisSupported', () => {
    it('detects missing window speech recognition gracefully in node/vitest', () => {
      expect(isSpeechRecognitionSupported()).toBe(false);
    });

    it('detects missing window speech synthesis gracefully in node/vitest', () => {
      expect(isSpeechSynthesisSupported()).toBe(false);
    });
  });

  describe('speakText with mock SpeechSynthesis', () => {
    beforeEach(() => {
      vi.restoreAllMocks();
    });

    it('calls window.speechSynthesis.speak with id-ID utterance', () => {
      const speakMock = vi.fn();
      const cancelMock = vi.fn();

      class MockUtterance {
        text: string;
        lang = '';
        rate = 1;
        pitch = 1;
        volume = 1;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
        }
      }

      const mockWindow = {
        speechSynthesis: {
          speak: speakMock,
          cancel: cancelMock,
        },
        SpeechSynthesisUtterance: MockUtterance,
      };

      vi.stubGlobal('window', mockWindow);
      vi.stubGlobal('speechSynthesis', mockWindow.speechSynthesis);
      vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);

      const controller = speakText('**Minum obat**');
      expect(speakMock).toHaveBeenCalledTimes(1);

      controller.cancel();
      expect(cancelMock).toHaveBeenCalledTimes(2);

      vi.unstubAllGlobals();
    });
  });
});
