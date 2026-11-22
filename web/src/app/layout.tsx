import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const outfit = localFont({
  src: [
    { path: './fonts/Outfit-Regular.ttf', weight: '400', style: 'normal' },
    { path: './fonts/Outfit-Bold.ttf', weight: '700', style: 'normal' },
  ],
  variable: '--font-outfit',
  display: 'swap',
});

const healtySans = localFont({
  src: [
    { path: './fonts/FiraSans-Book.ttf', weight: '400', style: 'normal' },
    { path: './fonts/FiraSans-Medium.ttf', weight: '500', style: 'normal' },
    { path: './fonts/FiraSans-SemiBold.ttf', weight: '600', style: 'normal' },
    { path: './fonts/FiraSans-Bold.ttf', weight: '700', style: 'normal' },
    { path: './fonts/FiraSans-ExtraBold.ttf', weight: '800', style: 'normal' },
  ],
  variable: '--font-healty-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://healty.id'),
  title: {
    default: 'HEALTY — Asisten Triase & Skrining Klinis AI',
    template: '%s | HEALTY',
  },
  description:
    'Platform asisten triase dan skrining klinis AI terakreditasi KMK 1186 & BPOM dengan LabScan LOINC, DermaScan Grad-CAM, WoundScan P3K, radar faskes, rekam medis SOAP Permenkes 24/2022, dan darurat 119.',
  keywords: [
    'kesehatan',
    'triase klinis',
    'KMK 1186',
    'BPOM PIONAS',
    'LabScan',
    'LOINC',
    'DermaScan',
    'WoundScan',
    'rekam medis SOAP',
    'Permenkes 24/2022',
    'faskes terdekat',
    'darurat 119',
    'Traspac Competition 2027',
  ],
  authors: [{ name: 'Tim HEALTY MediCore AI' }],
  creator: 'HEALTY MediCore AI',
  publisher: 'Traspac Competition 2027',
  openGraph: {
    title: 'HEALTY — Asisten Triase & Skrining Klinis AI',
    description:
      'Inovasi kesehatan cerdas terakreditasi KMK 1186 & BPOM untuk faskes primer dan masyarakat.',
    url: 'https://healty.id',
    siteName: 'HEALTY',
    locale: 'id_ID',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'HEALTY — Asisten Triase & Skrining Klinis AI',
    description:
      'Inovasi kesehatan cerdas terakreditasi KMK 1186 & BPOM untuk faskes primer dan masyarakat.',
  },
  alternates: {
    canonical: 'https://healty.id',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${outfit.variable} ${healtySans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
