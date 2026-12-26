'use client';

import { useEffect, useState } from 'react';
import { HearingAudioEngine } from './audio-engine';

export interface HearingAudio {
  engine: HearingAudioEngine;
  playingTone: boolean;
  setPlayingTone: (value: boolean) => void;
}

/** Engine audio satu per layar, plus state "sedang memutar" dan pembersihan saat dilepas. */
export function useHearingAudio(): HearingAudio {
  const [playingTone, setPlayingTone] = useState(false);
  const [engine] = useState(() => new HearingAudioEngine({ setPlayingTone }));

  useEffect(() => () => engine.dispose(), [engine]);

  return { engine, playingTone, setPlayingTone };
}
