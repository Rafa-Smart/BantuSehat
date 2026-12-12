'use client';

import './community-screen.css';
import { CommunityAppointmentsCard } from './community-appointments-card';
import { CommunityBookingCard } from './community-booking-card';
import { CommunityComposer } from './community-composer';
import { CommunityDoctorDirectory } from './community-doctor-directory';
import { CommunityFeed } from './community-feed';
import { CommunityIntro } from './community-intro';
import { CommunityMemberSearch } from './community-member-search';
import { CommunityProfileCard } from './community-profile-card';
import { CommunitySidebar } from './community-sidebar';
import { CommunityTopbar } from './community-topbar';
import { useCommunityScreen } from './use-community-screen';

export function CommunityScreen() {
  const screen = useCommunityScreen();
  const { me, appointments } = screen.feed;

  return (
    <div className="community-page min-h-[100dvh] text-slate-900">
      <CommunityTopbar screen={screen} />
      <div className="community-layout mx-auto grid max-w-[1600px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_minmax(0,720px)] lg:gap-8 lg:px-8 xl:grid-cols-[240px_minmax(0,720px)_270px] xl:justify-between">
      <CommunitySidebar screen={screen} />
      <div className="community-main min-w-0">
        <CommunityIntro screen={screen} />

        <CommunityComposer screen={screen} />

        <CommunityFeed screen={screen} />
      </div>

      <aside className="community-rightbar space-y-5 lg:col-start-2 xl:col-start-3 xl:row-start-1">
        <div className="community-consult-card rounded-[28px] bg-navy-900 p-6 text-white">
          <p className="text-sm font-bold text-sky-200">Konsultasi terarah</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight">Temukan dokter yang tepat.</h2>
          <p className="mt-3 text-sm leading-relaxed text-sky-100">
            Pilih jadwal dokter terverifikasi. Permintaan Anda bersifat privat.
          </p>
        </div>

        {me && <CommunityProfileCard screen={screen} />}

        {me && appointments.length > 0 && <CommunityAppointmentsCard screen={screen} />}

        <CommunityMemberSearch screen={screen} />

        <CommunityDoctorDirectory screen={screen} />

        <CommunityBookingCard screen={screen} />
      </aside>
      </div>
    </div>
  );
}
