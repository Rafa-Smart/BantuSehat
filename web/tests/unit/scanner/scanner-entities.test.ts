import { describe, expect, it } from 'vitest';
import {
  parseBiomarkerStatus,
  getBiomarkerStatusLabel,
  isAbcdeHighSuspicion,
  formatHamPercentage,
  isSkinMalignantRisk,
  isWoundSevere,
  type AbcdeCriteria,
  type SkinScanResult,
  type WoundScanResult,
} from '@/domain/entities/scanner';

describe('Scanner Domain Entities & Helpers', () => {
  describe('LabScan Biomarker Status', () => {
    it('normalizes case-insensitively and maps unknown to normal', () => {
      expect(parseBiomarkerStatus('LOW')).toBe('low');
      expect(parseBiomarkerStatus('High')).toBe('high');
      expect(parseBiomarkerStatus('PANIC')).toBe('panic');
      expect(parseBiomarkerStatus('kritis')).toBe('panic');
      expect(parseBiomarkerStatus('normal')).toBe('normal');
      expect(parseBiomarkerStatus('other_unknown')).toBe('normal');
    });

    it('returns official Indonesian uppercase labels', () => {
      expect(getBiomarkerStatusLabel('normal')).toBe('NORMAL');
      expect(getBiomarkerStatusLabel('low')).toBe('RENDAH');
      expect(getBiomarkerStatusLabel('high')).toBe('TINGGI');
      expect(getBiomarkerStatusLabel('panic')).toBe('NILAI PANIK (KRITIS)');
    });
  });

  describe('DermaScan ABCDE & HAM Probabilities', () => {
    it('detects high suspicion when positive visual findings >= 3', () => {
      const lowSuspicion: AbcdeCriteria = {
        asymmetry: true,
        borderIrregularity: false,
        colorVariegation: false,
        diameterGreaterThan6mm: null,
        evolving: null,
        positiveVisualFindings: 1,
      };
      expect(isAbcdeHighSuspicion(lowSuspicion)).toBe(false);

      const highSuspicion: AbcdeCriteria = {
        asymmetry: true,
        borderIrregularity: true,
        colorVariegation: true,
        diameterGreaterThan6mm: true,
        evolving: true,
        positiveVisualFindings: 3,
      };
      expect(isAbcdeHighSuspicion(highSuspicion)).toBe(true);
    });

    it('formats probability percentage correctly', () => {
      expect(formatHamPercentage(0.8542)).toBe('85.4%');
      expect(formatHamPercentage(0.05)).toBe('5.0%');
      expect(formatHamPercentage(1.0)).toBe('100.0%');
    });

    it('detects malignant risk for urgent and high risk categories', () => {
      const baseResult: SkinScanResult = {
        recordId: 'rec-123',
        predictedClass: 'mel',
        label: 'Melanoma',
        confidence: 0.92,
        abcde: {
          asymmetry: true,
          borderIrregularity: true,
          colorVariegation: true,
          diameterGreaterThan6mm: true,
          evolving: true,
          positiveVisualFindings: 3,
        },
        classProbabilities: [],
        riskCategory: 'urgent',
        visualDescription: 'Tampak lesi berpigmen dengan variasi warna dan tepi tidak teratur.',
        recommendation: 'Periksa ke faskes segera.',
        citations: [],
      };

      expect(isSkinMalignantRisk(baseResult)).toBe(true);
      expect(isSkinMalignantRisk({ ...baseResult, riskCategory: 'high' })).toBe(true);
      expect(isSkinMalignantRisk({ ...baseResult, riskCategory: 'moderate' })).toBe(false);
      expect(isSkinMalignantRisk({ ...baseResult, riskCategory: 'low' })).toBe(false);
    });
  });

  describe('WoundScan Severity', () => {
    it('detects severity when emergency level is not green', () => {
      const baseWound: WoundScanResult = {
        recordId: 'wound-1',
        woundType: 'Luka Bakar',
        label: 'Luka Bakar Derajat 2',
        burnDegree: 2,
        healingPhase: 'proliferative',
        estimatedHealingMinDays: 7,
        estimatedHealingMaxDays: 14,
        estimatedHealingDays: 7,
        isInfected: false,
        tetanusRisk: true,
        emergencyLevel: 'yellow',
        firstAid: {
          dos: ['Bilas air mengalir'],
          donts: ['Jangan oleskan pasta gigi'],
          immediateCleanInstruction: 'Bilas air mengalir',
        },
        recommendation: 'Periksakan ke faskes.',
        citations: [],
      };

      expect(isWoundSevere(baseWound)).toBe(true);
      expect(isWoundSevere({ ...baseWound, emergencyLevel: 'red' })).toBe(true);
      expect(isWoundSevere({ ...baseWound, emergencyLevel: 'green' })).toBe(false);
    });
  });
});
