export interface HwView {
  ear: 'right' | 'left';
  frequencyHz: number;
  levelIndex: number;
  relativeDb: number;
  freqIndex: number;
  progressFraction: number;
}

export interface DinView {
  trialIndex: number;
  snrDb: number;
}

export type TinnitusEar = 'right' | 'left' | 'both';
export type PlayToneFn = (hz: number, ear: 'right' | 'left' | 'both', amplitude: number, durationSec?: number) => void;
