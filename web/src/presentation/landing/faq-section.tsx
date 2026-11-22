import { FrostedGlassCard } from '../components/frosted-glass-card';

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQS: FaqItem[] = [
  {
    question: 'Apakah rekomendasi AI di HEALTY menggantikan diagnosis dokter?',
    answer:
      'Tidak. HEALTY berfungsi sebagai Clinical Decision Support System (CDSS) dan alat skrining awal berdasarkan standar KMK No. HK.01.07/MENKES/1186/2022. Seluruh hasil analisis bertujuan membantu navigasi faskes dan edukasi pertolongan pertama; diagnosis pasti dan resep obat keras tetap merupakan wewenang mutlak dokter berizin di fasilitas kesehatan.',
  },
  {
    question: 'Bagaimana HEALTY menjaga keamanan dan kerahasiaan data medis saya?',
    answer:
      'HEALTY mematuhi penuh Undang-Undang Perlindungan Data Pribadi (UU PDP No. 27/2022). Kami menerapkan enkripsi transit TLS 1.3, sesi terisolasi via cookie httpOnly sameSite: lax, sanitasi otomatis data PII pada log server, dan Row Level Security (RLS) di database. Anda memiliki hak penuh untuk menarik persetujuan atau menghapus seluruh akun dan data medis secara berjenjang kapan saja.',
  },
  {
    question: 'Apakah fitur Darurat 119 SOS dapat diakses tanpa login?',
    answer:
      'Ya. Pada kondisi kegawatdaruratan medis kritis, waktu sangat berharga. Fitur Darurat 119 SOS, integrasi dialer telepon darurat, dan ringkasan profil ICE (In Case of Emergency) dapat diakses langsung oleh siapa pun tanpa harus masuk atau memiliki akun terlebih dahulu.',
  },
  {
    question: 'Bagaimana cara kerja normalisasi hasil lab pada LabScan?',
    answer:
      'LabScan memanfaatkan mesin ekstraksi dokumen terintegrasi Microsoft MarkItDown untuk membaca teks dari file PDF maupun citra foto hasil lab. Nilai numerik dan satuan lab kemudian dinormalisasi secara otomatis sesuai kode baku LOINC standar Kementerian Kesehatan Republik Indonesia.',
  },
  {
    question: 'Apakah HEALTY dapat digunakan saat koneksi internet lambat atau offline?',
    answer:
      'Ya. HEALTY didesain sebagai Progressive Web App (PWA) dengan arsitektur ringan tanpa library besar. App shell disimpan dalam cache lokal browser dan profil darurat ICE tersimpan di penyimpanan lokal perangkat, sehingga informasi kontak darurat tetap dapat diakses saat koneksi terputus.',
  },
];

export interface FaqSectionProps {
  highContrast?: boolean;
  className?: string;
}

export function FaqSection({
  highContrast = false,
  className = '',
}: FaqSectionProps) {
  return (
    <section
      id="faq"
      aria-label="Pertanyaan yang kerap ditanyakan"
      className={`py-12 lg:py-20 ${className}`}
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header Seksi */}
        <div className="text-center space-y-3">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-sky-700 bg-sky-100 px-3 py-1 rounded-full">
            Pertanyaan Umum
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-navy-800 tracking-tight">
            Kerap Ditanyakan seputar HEALTY
          </h2>
          <p className="text-sm sm:text-base text-text-body leading-relaxed max-w-2xl mx-auto">
            Jawaban transparan seputar keandalan kecerdasan buatan, keamanan data pasien, dan
            kepatuhan regulasi kesehatan.
          </p>
        </div>

        {/* Accordion FAQ Native Details/Summary */}
        <div className="space-y-4">
          {FAQS.map((faq, idx) => (
            <FrostedGlassCard
              key={idx}
              highContrast={highContrast}
              padding="p-0"
              className="overflow-hidden transition-all text-left"
            >
              <details className="group px-6 py-1 select-none">
                <summary className="cursor-pointer font-bold text-[15px] sm:text-[16px] text-navy-800 flex items-center justify-between py-4 list-none outline-none focus-visible:text-sky-600">
                  <span className="pr-4">{faq.question}</span>
                  <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 group-open:rotate-180 transition-transform duration-200">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </span>
                </summary>
                <div className="pb-5 pt-1 text-xs sm:text-[13.5px] leading-relaxed text-text-body border-t border-slate-100 font-normal">
                  {faq.answer}
                </div>
              </details>
            </FrostedGlassCard>
          ))}
        </div>
      </div>
    </section>
  );
}
