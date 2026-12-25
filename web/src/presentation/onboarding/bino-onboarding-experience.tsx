"use client";

import { useEffect, useState } from "react";
import type { BinoPose } from "../components/bino-mascot";
import { OnboardingLayout } from "./bino-onboarding-sections";

export interface OnboardingStep {
  id: string;
  stepLabel: string;
  title: string;
  description: string;
  pose: BinoPose;
  accentClass: string;
  lottieAsset: string;
}

export const BINO_ONBOARDING_STEPS: OnboardingStep[] = [
  { id: "welcome", stepLabel: "01 / Kenalan", title: "Halo, aku Bino!", description: "Teman untuk memahami langkah kesehatan berikutnya.", pose: "waving", accentClass: "bg-sky-50", lottieAsset: "health_welcome.json" },
  { id: "triage", stepLabel: "02 / Keluhan & Skrining", title: "Ceritakan Keluhanmu", description: "Ceritakan gejala atau mulai skrining mandiri.", pose: "doctor", accentClass: "bg-sky-50", lottieAsset: "doctor_patient.json" },
  { id: "scanner", stepLabel: "03 / Pindai Cerdas", title: "Baca Lab, Kulit & Luka", description: "Bawa hasil pemeriksaan ke satu tempat.", pose: "lab", accentClass: "bg-rose-50", lottieAsset: "document_scan.json" },
  { id: "radar", stepLabel: "04 / Faskes & Darurat", title: "Siap Saat Dibutuhkan", description: "Cari bantuan dan siapkan ringkasan untuk dokter.", pose: "first-aid", accentClass: "bg-amber-50", lottieAsset: "emergency_ambulance.json" },
  { id: "privacy", stepLabel: "05 / Privasi & Aman", title: "Data Aman & Terkendali", description: "Kamu mengatur data. Dokter tetap jadi andalan.", pose: "clipboard", accentClass: "bg-indigo-50", lottieAsset: "privacy_security.json" },
];

export function BinoOnboardingExperience() {
  const [activeIndex, setActiveIndex] = useState(0);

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

  return <OnboardingLayout activeIndex={activeIndex} steps={BINO_ONBOARDING_STEPS} onSelect={setActiveIndex} />;
}
