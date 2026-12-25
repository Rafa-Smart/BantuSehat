import type { Metadata } from "next";
import { LandingPage } from "@/presentation/landing/landing-page";

export const metadata: Metadata = {
  title: "BantuSehat — Kesehatan keluarga dalam satu genggaman",
  description:
    "Chat AI yang menyertakan sumber, tes awal terpandu, tes mata dan telinga, pencarian puskesmas & rumah sakit, serta konsultasi video dengan dokter.",
};

export default function Home() {
  return <LandingPage />;
}
