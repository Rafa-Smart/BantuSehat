export interface HwView {
  ear: 'right' | 'left';
  frequencyHz: number;
  levelIndex: number;
  relativeDb: number;
  freqIndex: number;
  progressFraction: number;
  /** True saat pengulangan 1000 Hz di akhir tes. */
  retest: boolean;
}

export type PlayToneFn = (hz: number, ear: 'right' | 'left' | 'both', amplitude: number, durationSec?: number) => void;
