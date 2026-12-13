"use client";

import { useEffect, useState } from "react";
import type { BinoPose } from "../components/bino-mascot";
import { OnboardingDesktopLayout, OnboardingMobileLayout } from "./bino-onboarding-sections";

export interface OnboardingStep {
  id: string;
  stepLabel: string;
  title: string;
  description: string;
  pose: BinoPose;
  accentClass: string;
  badgeClass: string;
  lottieAsset: string;
}

export const BINO_ONBOARDING_STEPS: OnboardingStep[] = [
  { id: "welcome", stepLabel: "01 / Kenalan", title: "Halo, aku Bino!", description: "Teman untuk memahami langkah kesehatan berikutnya.", pose: "waving", accentClass: "from-sky-100/90 via-white to-cyan-50/80", badgeClass: "bg-sky-100 text-sky-800 border-sky-200", lottieAsset: "health_welcome.json" },
  { id: "triage", stepLabel: "02 / Triase & Skrining", title: "Ceritakan Keluhanmu", description: "Ceritakan gejala atau mulai skrining mandiri.", pose: "doctor", accentClass: "from-sky-100/85 via-white to-cyan-50/75", badgeClass: "bg-sky-100 text-sky-800 border-sky-200", lottieAsset: "doctor_patient.json" },
  { id: "scanner", stepLabel: "03 / Pindai Cerdas", title: "Baca Lab, Kulit & Luka", description: "Bawa hasil pemeriksaan ke satu tempat.", pose: "lab", accentClass: "from-rose-100/70 via-white to-orange-50/70", badgeClass: "bg-rose-100 text-rose-800 border-rose-200", lottieAsset: "document_scan.json" },
  { id: "radar", stepLabel: "04 / Faskes & Darurat", title: "Siap Saat Dibutuhkan", description: "Cari bantuan dan siapkan ringkasan untuk dokter.", pose: "first-aid", accentClass: "from-amber-100/80 via-white to-yellow-50/70", badgeClass: "bg-amber-100 text-amber-900 border-amber-200", lottieAsset: "emergency_ambulance.json" },
  { id: "privacy", stepLabel: "05 / Privasi & Aman", title: "Data Aman & Terkendali", description: "Kamu mengatur data. Dokter tetap jadi andalan.", pose: "clipboard", accentClass: "from-indigo-100/80 via-white to-sky-50/80", badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200", lottieAsset: "privacy_security.json" },
];

export function BinoOnboardingExperience() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = BINO_ONBOARDING_STEPS[activeIndex] ?? BINO_ONBOARDING_STEPS[0]!;
  const isLast = activeIndex === BINO_ONBOARDING_STEPS.length - 1;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown")
        setActiveIndex((p) => Math.min(BINO_ONBOARDING_STEPS.length - 1, p + 1));
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp")
        setActiveIndex((p) => Math.max(0, p - 1));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-dvh w-full">
      <OnboardingDesktopLayout activeIndex={activeIndex} setActiveIndex={setActiveIndex} current={current} isLast={isLast} />
      <OnboardingMobileLayout activeIndex={activeIndex} setActiveIndex={setActiveIndex} current={current} isLast={isLast} />
    </div>
  );
}
