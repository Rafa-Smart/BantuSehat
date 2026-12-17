import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=(self)' },
];

// Halaman ruang video Daily.co memuat iframe lintas-origin (*.daily.co) yang memerlukan
// izin kamera, mikrofon, autoplay, dan fullscreen agar panggilan 2 peserta berfungsi.
const consultationHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Permissions-Policy',
    value: ['camera', 'microphone', 'autoplay', 'fullscreen']
      .map((feature) => `${feature}=(self "https://*.daily.co" "https://*.dailywebrtc.com")`)
      .concat('geolocation=(self)').join(', '),
  },
];

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/(.*)', headers: securityHeaders },
      { source: '/app/konsultasi/:id', headers: consultationHeaders },
    ];
  },
};

export default config;
