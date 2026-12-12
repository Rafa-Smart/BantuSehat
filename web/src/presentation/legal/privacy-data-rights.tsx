/** Seksi 2: hak subjek data pasien. */
export function PrivacyDataRights() {
  return (
    <>
      {/* Seksi 2: Hak Subjek Data Pasien */}
      <section className="space-y-4 text-left">
        <h2 className="text-xl font-bold text-navy-800">
          2. Hak Subjek Data Pasien
        </h2>
        <p className="text-xs sm:text-sm text-text-body leading-relaxed font-normal">
          Berdasarkan Bab IV UU PDP, sebagai subjek data Anda memiliki hak-hak fundamental berikut:
        </p>
        <ul className="space-y-3 pt-1">
          <li className="flex items-start gap-3 p-4 rounded-xl bg-white/60 border border-white text-xs sm:text-sm">
            <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
              01
            </span>
            <div>
              <strong className="text-navy-800 block text-sm">
                Hak Mengakses &amp; Memperoleh Salinan Data
              </strong>
              <span className="text-text-muted leading-relaxed text-xs">
                Anda berhak meminta salinan data riwayat rekam medis SOAP, riwayat skrining foto, dan log kepatuhan obat Anda dalam format terstruktur yang dapat dibaca mesin.
              </span>
            </div>
          </li>

          <li className="flex items-start gap-3 p-4 rounded-xl bg-white/60 border border-white text-xs sm:text-sm">
            <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
              02
            </span>
            <div>
              <strong className="text-navy-800 block text-sm">
                Hak Memperbaiki &amp; Memperbarui Data
              </strong>
              <span className="text-text-muted leading-relaxed text-xs">
                Anda berhak memperbarui informasi profil, alergi obat, dan kontak darurat (ICE) kapan pun terjadi perubahan kondisi fisik.
              </span>
            </div>
          </li>

          <li className="flex items-start gap-3 p-4 rounded-xl bg-white/60 border border-white text-xs sm:text-sm">
            <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
              03
            </span>
            <div>
              <strong className="text-navy-800 block text-sm">
                Hak Menarik Kembali Persetujuan
              </strong>
              <span className="text-text-muted leading-relaxed text-xs">
                Anda berhak menarik persetujuan pemrosesan data kesehatan melalui menu Pengaturan Privasi di dalam aplikasi tanpa dikenakan biaya atau penalti.
              </span>
            </div>
          </li>
        </ul>
      </section>
    </>
  );
}
