import Link from 'next/link';
import { LandingFooter, LandingHeader } from './landing-chrome';
import { LandingHero } from './landing-hero';
import { LandingDay, LandingExplorer } from './landing-sections';
import { LandingClosing, LandingDoctors, LandingVision } from './landing-showcase';

export function LandingPage() {
  return (
    <div className="min-h-dvh bg-canvas-bg text-text-main">
      <Link href="#landing-title" className="sr-only focus:not-sr-only focus:inline-flex focus:p-3">Lewati ke konten</Link>
      <LandingHeader />
      <main className="mx-auto w-full max-w-[100rem] space-y-10 px-[clamp(1rem,2vw,2rem)] py-5 sm:space-y-14 sm:py-7">
        <LandingHero />
        <LandingExplorer />
        <span id="cara-pakai" />
        <LandingDay />
        <LandingDoctors />
        <span id="keamanan" />
        <LandingVision />
        <LandingClosing />
      </main>
      <LandingFooter />
    </div>
  );
}
