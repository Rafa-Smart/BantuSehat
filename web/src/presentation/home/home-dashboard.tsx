'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { HomeDashboardRepositoryImpl } from '@/composition/home';
import type { DashboardSummary } from '@/domain/entities/home-dashboard';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import { ArrowRightIcon, DocumentIcon, InfoIcon, NearMeIcon } from '../components/icons';
import { ExaminationCarousel } from './examination-carousel';
import { HomeReminderCard } from './home-reminder-card';
import { ServerConfigDialog } from './server-config-dialog';
import { HomeEarlyDetectionHub, HomeServiceGuide } from './home-dashboard-hub';
import { HomeHeader, HomeHeroCards, HomeHandshakeCard, HomePreventiveTracker } from './home-dashboard-sections';

export interface HomeDashboardProps {
  initialSummary: DashboardSummary;
  className?: string;
}

export function HomeDashboard({
  initialSummary,
  className = '',
}: HomeDashboardProps) {
  const [summary, setSummary] = useState<DashboardSummary>(initialSummary);
  const [showConfig, setShowConfig] = useState(false);

  useEffect(() => {
    let active = true;
    const repository = new HomeDashboardRepositoryImpl();
    const refresh = () => repository.getSummary().then((next) => {
      if (active) setSummary(next);
    }).catch(() => {});
    void refresh();
    window.addEventListener('healty:reminders-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      active = false;
      window.removeEventListener('healty:reminders-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return (
    <div className={`mx-auto grid w-full grid-cols-1 gap-4 pb-20 md:grid-cols-2 md:gap-5 md:pb-8 xl:grid-cols-12 xl:gap-4 ${className}`}>
      <HomeHeader setShowConfig={setShowConfig} />

      <HomeHeroCards />

      <HomeEarlyDetectionHub />

      <HomeServiceGuide />

      <HomeHandshakeCard />

      <HomePreventiveTracker />

      {/* 5. Examination Section (Lab, Skin, Wound) */}
      <ExaminationCarousel showSwipeHint className="md:col-span-2 xl:col-span-12 mt-1" />

      {/* 6. Radar / Health Services Card */}
      <Link
        href="/app/radar"
        className="block group rounded-2xl md:col-span-2 xl:col-span-4 focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.99] transition-transform"
        aria-label="Cari layanan kesehatan. Fasilitas dan obat di sekitar Anda."
      >
        <FrostedGlassCard
          radius={22}
          padding="p-3.5 sm:p-4"
          className="bg-[#EAF3F9]/90 border-slate-200/90 text-left hover:border-sky-300 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white text-navy-800 flex items-center justify-center shrink-0 border border-slate-200/70 shadow-xs">
              <NearMeIcon size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-navy-800 truncate">
                Cari layanan kesehatan
              </h3>
              <p className="text-xs text-text-muted mt-0.5 truncate">
                Fasilitas dan obat di sekitar Anda
              </p>
            </div>
            <span className="text-navy-800 shrink-0 group-hover:translate-x-0.5 transition-transform">
              <ArrowRightIcon size={16} />
            </span>
          </div>
        </FrostedGlassCard>
      </Link>

      {/* 7. Medication & Wound Reminders Card with 7-Day Streak */}
      <HomeReminderCard summary={summary} className="md:col-span-2 xl:col-span-4" />

      {/* 8. Medical Records (SOAP) Card */}
      <Link
        href="/app/catatan"
        className="block group rounded-2xl md:col-span-2 xl:col-span-4 focus:outline-none focus:ring-2 focus:ring-sky-500 active:scale-[0.99] transition-transform"
        aria-label="Catatan kesehatan. Tinjau ringkasan dan dokumen SOAP."
      >
        <FrostedGlassCard
          radius={21}
          padding="p-3.5 sm:p-4"
          className="bg-white/80 border-slate-200/90 text-left hover:border-sky-300 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-navy-800 flex items-center justify-center shrink-0 border border-sky-200/60 shadow-xs">
              <DocumentIcon size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-navy-800 truncate">
                Catatan kesehatan
              </h3>
              <p className="text-xs text-text-muted mt-0.5 truncate">
                Tinjau ringkasan dan dokumen SOAP
              </p>
            </div>
            <span className="text-text-muted group-hover:text-navy-800 shrink-0 group-hover:translate-x-0.5 transition-transform">
              <ArrowRightIcon size={16} />
            </span>
          </div>
        </FrostedGlassCard>
      </Link>

      {/* 9. Disclaimer Medis Footer */}
      <div className="flex items-start gap-2 pt-2 text-left text-text-muted text-xs leading-relaxed md:col-span-2 xl:col-span-12">
        <span className="shrink-0 mt-0.5 text-text-muted">
          <InfoIcon size={16} />
        </span>
        <p>
          Informasi BantuSehat tidak menggantikan pemeriksaan tenaga medis. Jika keadaan darurat, hubungi 119.
        </p>
      </div>

      {/* Server Config Modal */}
      <ServerConfigDialog
        isOpen={showConfig}
        onClose={() => setShowConfig(false)}
      />
    </div>
  );
}

