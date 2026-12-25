import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { OAuthHashHandler } from '@/presentation/auth/oauth-hash-handler';
import { AndroidLockedAlertHost } from '@/presentation/components/android-locked-alert-host';
import { RateLimitFetchBridge } from '@/presentation/components/rate-limit-fetch-bridge';
import { RateLimitToastHost } from '@/presentation/components/rate-limit-toast-host';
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
  preload: false,
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://www.bantusehat.web.id'),
  title: {
    default: 'BantuSehat — Mulai dari yang Anda rasakan',
    template: '%s | BantuSehat',
  },
  description:
    'BantuSehat membantu Anda memahami keluhan, membaca hasil pemeriksaan, dan menemukan layanan kesehatan. Panduan awal tidak menggantikan tenaga kesehatan.',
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
  ],
  authors: [{ name: 'Tim BantuSehat MediCore AI' }],
  creator: 'BantuSehat MediCore AI',
  publisher: 'BantuSehat',
  openGraph: {
    title: 'BantuSehat — Mulai dari yang Anda rasakan',
    description:
      'Panduan awal untuk keluhan, hasil pemeriksaan, dan layanan kesehatan di sekitar Anda.',
    url: 'https://www.bantusehat.web.id',
    siteName: 'BantuSehat',
    locale: 'id_ID',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BantuSehat — Mulai dari yang Anda rasakan',
    description:
      'Panduan awal untuk keluhan, hasil pemeriksaan, dan layanan kesehatan di sekitar Anda.',
  },
  alternates: {
    canonical: 'https://www.bantusehat.web.id',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" data-scroll-behavior="smooth" className={`${outfit.variable} ${healtySans.variable}`}>
      <body>
        <OAuthHashHandler />
        <RateLimitFetchBridge />
        <RateLimitToastHost />
        <AndroidLockedAlertHost />
        {children}
      </body>
    </html>
  );
}
