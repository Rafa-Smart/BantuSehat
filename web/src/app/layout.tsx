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
  title: 'HEALTY — Asisten Kesehatan Pintar',
  description: 'Triase klinis, pemindaian laboratorium, kulit, dan luka, radar faskes, serta catatan RME dalam satu aplikasi.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${outfit.variable} ${healtySans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
