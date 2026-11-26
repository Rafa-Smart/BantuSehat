import { PublicFooter } from '@/presentation/landing/public-footer';
import { PublicNavbar } from '@/presentation/landing/public-navbar';
import { LandingExperience } from '@/presentation/landing/landing-experience';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';

export default function Home() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col">
      <PublicNavbar />
      <main className="flex-1">
        <LandingExperience />
      </main>
      <PublicFooter />
    </GlassBackdrop>
  );
}
