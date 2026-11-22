import { FrostedGlassCard } from '../components/frosted-glass-card';
import { CheckIcon } from '../components/icons';

export interface SecurityComplianceSectionProps {
  highContrast?: boolean;
  className?: string;
}

const PILLARS = [
  {
    title: 'Kepatuhan UU PDP No. 27/2022',
    desc: 'Persetujuan eksplisit berversi (patient_privacy_consents), pencatatan audit log, dan hak penuh subjek data termasuk penarikan izin pemrosesan data.',
    badge: 'UU PDP 27/2022',
  },
  {
    title: 'Sanitasi Log & Zero PII Leakage',
    desc: 'Koordinat GPS mentah, NIK, dan keluhan klinis disanitasi otomatis sebelum dicatat. Data medis tidak pernah bocor ke telemetri publik.',
    badge: 'Zero PII',
  },
  {
    title: 'BFF Security & Cookie httpOnly',
    desc: 'Backend-for-Frontend terisolasi, cookie sesi httpOnly sameSite: lax, proteksi x-healty-csrf, dan pembatasan upload ketat 11MB.',
    badge: 'BFF Guard',
  },
  {
    title: 'Model STRIDE & PostgreSQL RLS',
    desc: 'Row Level Security (RLS) multitenant ketat di Supabase. Pasien hanya dapat membaca dan menulis data yang sah menjadi hak miliknya.',
    badge: 'STRIDE Model',
  },
];

export function SecurityComplianceSection({
  highContrast = false,
  className = '',
}: SecurityComplianceSectionProps) {
  return (
    <section
      id="keamanan"
      aria-label="Keamanan dan kepatuhan regulasi"
      className={`py-12 lg:py-20 ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Header Seksi */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-sky-700 bg-sky-100 px-3 py-1 rounded-full">
            Keamanan & Regulasi
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-navy-800 tracking-tight">
            Perlindungan Data Medis Standar Tertinggi
          </h2>
          <p className="text-sm sm:text-base text-text-body leading-relaxed">
            Privasi dan kedaulatan data pasien adalah prioritas mutlak. Seluruh arsitektur dibangun
            untuk mematuhi regulasi kesehatan dan perlindungan data pribadi Republik Indonesia.
          </p>
        </div>

        {/* 4 Pilar Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {PILLARS.map((item, idx) => (
            <FrostedGlassCard
              key={idx}
              highContrast={highContrast}
              padding="p-6"
              className="flex flex-col justify-between space-y-4 text-left"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-sky-700 bg-sky-100 px-2.5 py-0.5 rounded-full">
                  {item.badge}
                </span>
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <CheckIcon size={12} />
                </span>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-[16px] font-bold text-navy-800 leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-text-body leading-relaxed font-normal">
                  {item.desc}
                </p>
              </div>
            </FrostedGlassCard>
          ))}
        </div>

        {/* Jaminan Penghapusan Akun */}
        <div className="p-6 rounded-2xl bg-slate-900 text-white text-center max-w-3xl mx-auto shadow-md space-y-2">
          <h3 className="text-sm font-bold text-sky-300 uppercase tracking-wider">
            Hak Kendali Data Pasien
          </h3>
          <h4 className="text-lg font-bold text-white">
            Penghapusan Akun Berjenjang
          </h4>
          <p className="text-xs text-slate-300 leading-relaxed max-w-xl mx-auto font-normal">
            Kapan pun Anda menghendaki, Anda dapat menarik persetujuan privasi dan menghapus seluruh akun.
            Sistem secara otomatis membersihkan berkas scan di storage, seluruh riwayat rekam medis SOAP,
            dan kredensial autentikasi secara permanen.
          </p>
        </div>
      </div>
    </section>
  );
}
