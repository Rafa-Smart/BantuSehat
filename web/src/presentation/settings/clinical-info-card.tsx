export function ClinicalInfoCard() {
  return (
    <section
      aria-labelledby="clinical-info-heading"
      className="settings-card lg:col-span-12 p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 id="clinical-info-heading" className="text-base font-extrabold text-[#0b2d3d] tracking-tight">
            Informasi Klinis, Panduan &amp; Kebijakan
          </h3>
          <p className="text-xs text-[#526e7b] mt-1">
            Rujukan standar Kemenkes RI (KMK 1186/2022), panduan penggunaan BantuSehat, kebijakan privasi UU PDP, dan batasan medis.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/panduan"
            className="inline-flex items-center min-h-10 px-4 py-2 rounded-xl bg-[#eaf6f7] hover:bg-[#d7ecee] border border-[#cce6ea] text-xs font-bold text-[#0c5260] transition-colors"
          >
            Panduan Pengguna
          </a>
          <a
            href="/privasi"
            className="inline-flex items-center min-h-10 px-4 py-2 rounded-xl bg-[#eaf6f7] hover:bg-[#d7ecee] border border-[#cce6ea] text-xs font-bold text-[#0c5260] transition-colors"
          >
            Kebijakan Privasi
          </a>
          <a
            href="/disclaimer-medis"
            className="inline-flex items-center min-h-10 px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-bold text-amber-900 transition-colors"
          >
            Disclaimer Medis
          </a>
        </div>
      </div>
    </section>
  );
}
