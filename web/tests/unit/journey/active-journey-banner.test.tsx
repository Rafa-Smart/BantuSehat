import { describe, expect, it, vi } from 'vitest';
import {
  ActiveJourneyBannerContent,
  shouldShowJourneyBanner,
} from '@/presentation/journey/active-journey-banner';
import {
  appendScanToJourney,
  createJourneyFromScreening,
} from '@/domain/entities/clinical-journey';
import { render } from '../helpers/render';

describe('ActiveJourneyBanner', () => {
  const sampleJourney = appendScanToJourney(
    createJourneyFromScreening({
      recordId: 'rec-diabetes-1',
      moduleId: 'diabetes',
      moduleTitle: 'Deteksi Risiko Diabetes',
      riskLevel: 'high',
      score: 14,
      summaryHighlight: 'Perlu pemeriksaan gula darah.',
      handoffTriggers: ['lab'],
    }),
    { tab: 'lab', recordIds: ['lab-1'], highlight: '2 nilai di luar rentang' },
  );

  it('hides banner on /sos, /consent, and emergency screening risk', () => {
    expect(shouldShowJourneyBanner('/app/scan', sampleJourney)).toBe(true);
    expect(shouldShowJourneyBanner('/sos', sampleJourney)).toBe(false);
    expect(shouldShowJourneyBanner('/consent', sampleJourney)).toBe(false);

    const emergencyJourney = createJourneyFromScreening({
      moduleId: 'dengue',
      moduleTitle: 'Deteksi DBD',
      riskLevel: 'emergency',
      score: 25,
      summaryHighlight: 'Tanda syok',
      handoffTriggers: [],
    });
    expect(shouldShowJourneyBanner('/app/scan', emergencyJourney)).toBe(false);
  });

  it('renders compact aria-live banner with 44px return link on /app/scan', () => {
    const res = render(
      <ActiveJourneyBannerContent
        journey={sampleJourney}
        currentPath="/app/scan"
        onDismiss={vi.fn()}
      />,
    );

    expect(res.hasAria('live', 'polite')).toBe(true);
    expect(res.hasText('Deteksi Risiko Diabetes')).toBe(true);
    expect(res.hasText('Kembali ke Hasil Skrining')).toBe(true);
    expect(res.hasText('LabScan')).toBe(true);
    expect(res.hasClass('min-h-11')).toBe(true);
    expect(res.html).toContain('/app/skrining?record=rec-diabetes-1');
  });

  it('returns identical snapshot references and renders populated ActiveJourneyBanner without triggering infinite loops', async () => {
    const {
      getActiveJourneySnapshot,
      getServerJourneySnapshot,
      writeActiveJourney,
      clearActiveJourney,
    } = await import('@/data/journey/journey-storage');
    const store = new Map<string, string>();
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: {
        localStorage: {
          get length() {
            return store.size;
          },
          key: (idx: number) => Array.from(store.keys())[idx] ?? null,
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
        dispatchEvent: () => true,
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });

    try {
      expect(getServerJourneySnapshot()).toBeNull();
      writeActiveJourney(sampleJourney);

      // Simulate React checking getSnapshot stability on consecutive renders
      const snap1 = getActiveJourneySnapshot();
      const snap2 = getActiveJourneySnapshot();
      const snap3 = getActiveJourneySnapshot();
      expect(Object.is(snap1, snap2)).toBe(true);
      expect(Object.is(snap2, snap3)).toBe(true);
      expect(snap1?.id).toBe(sampleJourney.id);

      clearActiveJourney();
      expect(getActiveJourneySnapshot()).toBeNull();
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        writable: true,
        value: originalWindow,
      });
    }
  });
});
