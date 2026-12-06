import type { Metadata } from "next";
import { LandingPage } from "@/presentation/landing/landing-page";

export const metadata: Metadata = {
  title: "BantuSehat — Kesehatan keluarga dalam satu genggaman",
  description:
    "Chat AI Klinis RAG, skrining terpandu, tes pancaindra, Radar fasilitas kesehatan, dan konsultasi video dokter sesuai jadwal.",
};

export default function Home() {
  return <LandingPage />;
}
