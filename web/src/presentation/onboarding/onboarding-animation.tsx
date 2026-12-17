'use client';

import { Lottie, LottieDisplay, LottieLoading } from 'lottie-react';
import { LoadingSkeleton } from '../components/loading-skeleton';

export function OnboardingAnimation({ src }: { src: string }) {
  return (
    <Lottie src={src} autoplay loop className="relative h-full w-full">
      <LottieDisplay className="h-full w-full" />
      <LottieLoading showAfter={0}>
        <LoadingSkeleton variant="media" className="h-full w-full opacity-40" />
      </LottieLoading>
    </Lottie>
  );
}
