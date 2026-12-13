import Link from "next/link";
import { LandingMotion } from "./landing-motion";
import { LandingFooter, LandingHeader } from "./landing-chrome";
import { LandingHero } from "./landing-hero";
import { LandingDay, LandingExplorer, LandingFeatures } from "./landing-sections";
import { LandingClosing, LandingDoctors, LandingVision } from "./landing-showcase";
import "./reference-landing.css";
import "./landing-story.css";

export function LandingPage() {
  return (
    <div className="bantusehat-landing">
      <LandingHeader />
      <Link className="skip-link" href="#landing-title">
        Lewati ke konten
      </Link>
      <main>
        <LandingHero />
        <LandingFeatures />
        <span id="cara-pakai" className="anchor-alias" aria-hidden="true" />
        <LandingDay />
        <LandingExplorer />
        <LandingDoctors />
        <span id="keamanan" className="anchor-alias" aria-hidden="true" />
        <LandingVision />
      </main>
      <LandingClosing />
      <LandingFooter />
      <LandingMotion />
    </div>
  );
}
