import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ClinicalScopeBanner } from '@/presentation/chat/clinical-scope-banner';
import { RedFlagEmergencyNotice } from '@/presentation/chat/red-flag-emergency-notice';
import { StarterPrompts } from '@/presentation/chat/starter-prompts';
import { ClinicalParametersDialog } from '@/presentation/chat/clinical-parameters-dialog';

describe('Chat presentation components', () => {
  describe('ClinicalScopeBanner', () => {
    it('renders disclaimer text and info icon', () => {
      const html = renderToString(<ClinicalScopeBanner />);
      expect(html).toContain('Asisten memberi informasi awal, bukan diagnosis tenaga medis.');
    });
  });

  describe('RedFlagEmergencyNotice', () => {
    it('renders emergency header, default instruction, and 119 dialer button', () => {
      const html = renderToString(<RedFlagEmergencyNotice />);
      expect(html).toContain('KEDARURATAN MEDIS TERDETEKSI');
      expect(html).toContain('Segera hubungi ambulans 119');
      expect(html).toContain('tel:119');
      expect(html).toContain('Buka Telepon • 119');
    });

    it('renders custom emergency instruction when provided', () => {
      const html = renderToString(
        <RedFlagEmergencyNotice instruction="Pasien mengalami penurunan kesadaran. Segera ke IGD." />,
      );
      expect(html).toContain('Pasien mengalami penurunan kesadaran. Segera ke IGD.');
    });
  });

  describe('StarterPrompts', () => {
    it('renders prompt chips with exact mobile text', () => {
      const onSelect = vi.fn();
      const html = renderToString(<StarterPrompts onSelectPrompt={onSelect} />);
      expect(html).toContain('Mulai dengan contoh');
      expect(html).toContain('Saya demam sejak kemarin');
      expect(html).toContain('Saya batuk dan pilek');
      expect(html).toContain('Saya merasa nyeri');
    });
  });

  describe('ClinicalParametersDialog', () => {
    it('renders pain scale and complaint duration with current values', () => {
      const html = renderToString(
        <ClinicalParametersDialog
          isOpen={true}
          painScale={7}
          durationDays={3}
          onPainScaleChange={vi.fn()}
          onDurationDaysChange={vi.fn()}
          onClose={vi.fn()}
        />,
      );
      expect(html).toContain('Parameter klinis');
      expect(html).toContain('7/10');
      expect(html).toContain('3 hari');
      expect(html).toContain('Selesai');
    });

    it('renders unrecorded status when values are null or undefined', () => {
      const html = renderToString(
        <ClinicalParametersDialog
          isOpen={true}
          painScale={null}
          durationDays={null}
          onPainScaleChange={vi.fn()}
          onDurationDaysChange={vi.fn()}
          onClose={vi.fn()}
        />,
      );
      expect(html).toContain('Nyeri');
      expect(html).toContain('durasi');
      expect(html).toContain('belum dicatat');
    });

    it('returns null when isOpen is false', () => {
      const html = renderToString(
        <ClinicalParametersDialog
          isOpen={false}
          painScale={null}
          durationDays={null}
          onPainScaleChange={vi.fn()}
          onDurationDaysChange={vi.fn()}
          onClose={vi.fn()}
        />,
      );
      expect(html).toBe('');
    });
  });
});
