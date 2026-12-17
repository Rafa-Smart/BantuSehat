'use client';

import './community-screen.css';
import { WorkspacePageHeader, workspacePrimaryAction } from '../workspace/workspace-page-header';
import { WorkspacePublicFrame } from '../workspace/workspace-public-frame';
import { CommunityAppointmentsCard } from './community-appointments-card';
import { CommunityBookingCard } from './community-booking-card';
import { CommunityComposer } from './community-composer';
import { CommunityDoctorDirectory } from './community-doctor-directory';
import { CommunityFeed } from './community-feed';
import { CommunityIcon } from './community-icon';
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
    <div className="community-page min-h-dvh bg-canvas-bg text-slate-900">
      <WorkspacePublicFrame>
        <WorkspacePageHeader
          title="Komunitas"
          description="Bagikan pengalaman kesehatan dan temukan dukungan dari sesama anggota."
          actions={
            <button type="button" onClick={screen.posting.openComposer} className={workspacePrimaryAction}>
              <CommunityIcon name="plus" /> Bagikan cerita
            </button>
          }
        />
        <CommunityTopbar screen={screen} />

        <div className="community-layout grid items-start gap-4 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[minmax(10rem,13rem)_minmax(0,1fr)_minmax(15rem,19rem)]">
          <CommunitySidebar screen={screen} />
          <div className="community-main min-w-0">
            <CommunityIntro screen={screen} />
            <CommunityComposer screen={screen} />
            <CommunityFeed screen={screen} />
          </div>

          <aside className="community-rightbar gap-4 lg:col-start-2 xl:col-start-3 xl:row-start-1">
            <div className="rounded-2xl border bg-white p-4">
              <h2 className="text-base font-bold text-navy-900">Temukan dokter</h2>
              <p className="mt-1 text-sm leading-relaxed text-text-muted">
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
      </WorkspacePublicFrame>
    </div>
  );
}
