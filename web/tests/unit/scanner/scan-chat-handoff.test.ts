import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildSkinChatHandoff,
  buildWoundChatHandoff,
  consumeScanChatHandoff,
  writeScanChatHandoff,
} from '@/data/scanner/scan-chat-handoff';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('scan to chat handoff', () => {
  it('moves detailed scan context through one-time session storage', () => {
    vi.stubGlobal('window', { sessionStorage: new MemoryStorage() });
    writeScanChatHandoff({ prompt: 'detail hasil scan', referralSource: 'DermaScan' });

    expect(consumeScanChatHandoff()).toMatchObject({
      prompt: 'detail hasil scan',
      referralSource: 'DermaScan',
    });
    expect(consumeScanChatHandoff()).toBeNull();
  });

  it('builds useful skin and wound prompts instead of forwarding only a label', () => {
    const skin = buildSkinChatHandoff({
      recordId: 'skin-1', predictedClass: 'wound', label: 'Tampak Luka atau Lecet',
      confidence: 0.7, riskCategory: 'unknown', recommendation: 'Gunakan WoundScan',
      visualDescription: 'Tampak area lecet kemerahan tanpa lesi berpigmen yang jelas.',
      abcde: { asymmetry: false, borderIrregularity: false, colorVariegation: false, diameterGreaterThan6mm: null, evolving: null, positiveVisualFindings: 0 },
      classProbabilities: [], citations: [],
    });
    const wound = buildWoundChatHandoff({
      recordId: 'wound-1', woundType: 'abrasion', label: 'Luka Lecet',
      isInfected: false, tetanusRisk: false, emergencyLevel: 'green',
      firstAid: { dos: [], donts: [], immediateCleanInstruction: 'Bilas' },
      recommendation: 'Rawat dan pantau', citations: [],
    });

    expect(skin.prompt).toContain('Tampak Luka atau Lecet');
    expect(skin.prompt).toContain('Gunakan WoundScan');
    expect(skin.prompt).toContain('Tampak area lecet kemerahan');
    expect(skin.prompt).toContain('skin-1');
    expect(wound.prompt).toContain('Tanda yang dapat sesuai infeksi: tidak');
    expect(wound.prompt).toContain('wound-1');
  });
});
