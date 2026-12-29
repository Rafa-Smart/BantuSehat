export const GOOGLE_DEMO_MESSAGE =
  'Saat ini karena masih mode lomba, tidak ada yang bisa masuk kecuali akun admin, dokter, dan pasien yang sudah disediakan di Catatan untuk Dewan Juri (silakan dewan juri cek catatannya), dan bagi juri yang mau lihat alur login, register, dan lupa sandi bisa lihat video demo aplikasi saya bagian alur login 3 POV. Bagi yang lain yang mau lihat demonya, silakan lihat saja di repo untuk fitur dan gambar-gambarnya.';

/** Penjelasan singkat bahwa masuk dan daftar dibatasi selama masa lomba. */
export function GoogleDemoNotice({ className = '' }: { className?: string }) {
  return (
    <div data-testid="google-demo-notice" role="note"
      className={`p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 leading-relaxed font-medium ${className}`}>
      {GOOGLE_DEMO_MESSAGE}
    </div>
  );
}
