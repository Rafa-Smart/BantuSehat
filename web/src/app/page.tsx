import { BentoFeaturesSection } from '@/presentation/landing/bento-features-section';
import { FaqSection } from '@/presentation/landing/faq-section';
import { HeroSection } from '@/presentation/landing/hero-section';
import { ProblemSolutionSection } from '@/presentation/landing/problem-solution-section';
import { PublicFooter } from '@/presentation/landing/public-footer';
import { PublicNavbar } from '@/presentation/landing/public-navbar';
import { SecurityComplianceSection } from '@/presentation/landing/security-compliance-section';
import { WorkflowSection } from '@/presentation/landing/workflow-section';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';

export default function Home() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col">
      <PublicNavbar />
      <main className="flex-1">
        <HeroSection />
        <ProblemSolutionSection />
        <BentoFeaturesSection />
        <WorkflowSection />
        <SecurityComplianceSection />
        <FaqSection />
      </main>
      <PublicFooter />
    </GlassBackdrop>
  );
}
