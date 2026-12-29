export const GOOGLE_DEMO_MESSAGE =
  'Masuk dengan Google sedang dalam masa demo. Alur daftar dan masuk dengan Google dapat dilihat pada video demo yang disertakan di berkas pengumpulan. Untuk mencoba aplikasi, silakan masuk dengan email dan kata sandi.';

/** Penjelasan singkat bahwa masuk dengan Google sedang masa demo. */
export function GoogleDemoNotice({ className = '' }: { className?: string }) {
  return (
    <div data-testid="google-demo-notice" role="note"
      className={`p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 leading-relaxed font-medium ${className}`}>
      {GOOGLE_DEMO_MESSAGE}
    </div>
  );
}
