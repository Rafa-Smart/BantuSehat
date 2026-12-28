import type { NextConfig } from 'next';

// Kebijakan CSP dipasang sebagai Report-Only terlebih dahulu: pelanggaran hanya muncul di
// konsol browser dan tidak ada fitur yang diblokir. Setelah halaman utama bersih dari
// pelanggaran, ganti key menjadi 'Content-Security-Policy' lalu hapus 'unsafe-inline'
// secara bertahap dengan nonce.
const contentSecurityPolicy = {
  'default-src': ["'self'"],
  'script-src': ["'self'", "'unsafe-inline'", 'https://telegram.org'],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:', 'https:'],
  'font-src': ["'self'"],
  'connect-src': [
    "'self'",
    'https://*.supabase.co',
    'https://*.daily.co',
    'wss://*.daily.co',
    'https://*.dailywebrtc.com',
    'https://*.dailywebrtc.net',
  ],
  'frame-src': [
    'https://*.daily.co',
    'https://*.dailywebrtc.com',
    'https://*.dailywebrtc.net',
    'https://oauth.telegram.org',
    'https://www.openstreetmap.org',
    'https://www.google.com',
    'https://maps.google.com',
  ],
  'media-src': ["'self'", 'blob:'],
  'worker-src': ["'self'", 'blob:'],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'none'"],
};

const contentSecurityPolicyValue = Object.entries(contentSecurityPolicy)
  .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
  .join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy-Report-Only', value: contentSecurityPolicyValue },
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
      .map((feature) => `${feature}=(self "https://*.daily.co" "https://*.dailywebrtc.com" "https://*.dailywebrtc.net")`)
      .concat('geolocation=(self)').join(', '),
  },
];

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/(.*)', headers: securityHeaders },
      // Aset statis bernama tetap: simpan di browser/CDN seminggu agar kunjungan ulang tidak mengunduh ulang.
      {
        source: '/:dir(mascot|lottie|landing|fonts|dashboard-clone)/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }],
      },
      { source: '/app/konsultasi/:id', headers: consultationHeaders },
    ];
  },
};

export default config;
