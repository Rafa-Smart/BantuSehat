export interface PublicFooterProps {
  className?: string;
}

export function PublicFooter({ className = '' }: PublicFooterProps) {
  return (
    <footer
      role="contentinfo"
      aria-label="Informasi hak cipta dan navigasi footer"
      className={`border-t border-slate-200/80 bg-white/70 backdrop-blur-xl py-12 select-none ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 text-left">
          {/* Kolom 1: Brand & Ajang Lomba */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-navy-800 text-white flex items-center justify-center font-black text-sm shadow-xs">
                H
              </div>
              <div>
                <span className="block font-black text-navy-800 text-base leading-tight">
                  HEALTY
                </span>
                <span className="block font-bold text-[10px] text-sky-600 leading-none">
                  MediCore AI
                </span>
              </div>
            </div>

            <p className="text-xs text-text-body leading-relaxed font-normal">
              Asisten Triase & Skrining Klinis Terakreditasi AI untuk Traspac Competition 2027.
            </p>

            <div className="inline-block px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-semibold text-sky-900">
              Traspac Competition 2027
            </div>
          </div>

          {/* Kolom 2: Navigasi Cepat */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-navy-800">
              Navigasi Cepat
            </h3>
            <ul className="space-y-2 text-xs text-text-body font-medium">
              <li>
                <a href="#fitur" className="hover:text-navy-800 transition-colors">
                  Fitur Unggulan
                </a>
              </li>
              <li>
                <a href="#cara-pakai" className="hover:text-navy-800 transition-colors">
                  Cara Pakai
                </a>
              </li>
              <li>
                <a href="#keamanan" className="hover:text-navy-800 transition-colors">
                  Keamanan & UU PDP
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-navy-800 transition-colors">
                  Pertanyaan Umum (FAQ)
                </a>
              </li>
              <li>
                <a href="/panduan" className="text-sky-700 font-semibold hover:underline">
                  Panduan Lengkap
                </a>
              </li>
            </ul>
          </div>

          {/* Kolom 3: Regulasi & Legal */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-navy-800">
              Regulasi & Legal
            </h3>
            <ul className="space-y-2 text-xs text-text-body font-medium">
              <li>
                <a href="/privasi" className="hover:text-navy-800 transition-colors">
                  Kebijakan Privasi
                </a>
              </li>
              <li>
                <a href="/disclaimer-medis" className="hover:text-navy-800 transition-colors">
                  Penafian Medis
                </a>
              </li>
              <li>
                <a href="/sos" className="text-rose-600 font-bold hover:underline">
                  Pusat Darurat 119 SOS
                </a>
              </li>
            </ul>
          </div>

          {/* Kolom 4: Repositori & Infrastruktur */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-navy-800">
              Infrastruktur & Kode
            </h3>
            <ul className="space-y-2 text-xs text-text-body font-medium">
              <li>
                <a
                  href="https://github.com/Rafa-Smart/healty-app"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-navy-800 transition-colors"
                >
                  Kode Sumber GitHub
                </a>
              </li>
              <li>
                <a
                  href="https://huggingface.co/spaces/rafa-smart/ai-healty-backend"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-navy-800 transition-colors"
                >
                  Backend Hugging Face Spaces
                </a>
              </li>
              <li>
                <span className="text-emerald-700 font-semibold">
                  100% Cloud Serverless & Gratis
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Garis Pembatas Bawah & Hak Cipta */}
        <div className="pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left text-xs text-text-muted">
          <p>
            © 2027 HEALTY (MediCore AI) — Siswa SMK Tingkat Akhir (Solo Developer). Hak cipta dilindungi undang-undang.
          </p>
          <p className="text-[11px] font-semibold text-slate-500">
            Tema: &ldquo;Innovate to Elevate the Future with Tech&rdquo;
          </p>
        </div>
      </div>
    </footer>
  );
}
