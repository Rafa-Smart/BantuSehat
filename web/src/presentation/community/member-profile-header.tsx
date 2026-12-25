import Link from 'next/link';
import type { CommunityMember } from '@/composition/community';
import { CommunityIcon } from './community-icon';
import { CHAT_LOCKED_NOTE, SCHEDULE_ANCHOR } from './doctor-schedule-section';

const OUTLINE_ACTION =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-sky-200 px-3.5 py-2 text-sm font-semibold text-navy-900 transition-colors hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600';
const PRIMARY_ACTION =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy-900 px-3.5 py-2 text-sm font-bold text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600';

interface MemberProfileHeaderProps {
  member: CommunityMember;
  viewer: CommunityMember | null;
  editing: boolean;
  onToggleEditing: () => void;
  onToggleFollow: () => Promise<void>;
}

/** Kartu profil: satu-satunya header halaman (navbar situs sudah ada di atasnya). */
export function MemberProfileHeader({ member, viewer, editing, onToggleEditing, onToggleFollow }: MemberProfileHeaderProps) {
  const isSelf = viewer?.user_id === member.user_id;
  const isDoctor = member.role === 'doctor' && member.doctor_status === 'approved';
  const showChat = !isSelf && (!isDoctor || member.chat_allowed === true);
  const dashboardHref = viewer?.role === 'doctor' || viewer?.role === 'doctor_applicant' ? '/app/dokter' : '/app/pengaturan';
  const chatHref = `/app/chats?to=${encodeURIComponent(member.user_id)}`;

  return (
    <header className="rounded-[28px] border border-sky-100 bg-white p-5 sm:p-6">
      <Link href="/komunitas" className="text-xs font-semibold text-sky-700 hover:underline">← Komunitas</Link>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-teal-50 text-2xl font-bold text-teal-800">
            {member.display_name[0]?.toUpperCase() ?? 'A'}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-teal-700">
              {isDoctor ? `Dokter terverifikasi${member.specialty ? ` · ${member.specialty}` : ''}` : 'Anggota komunitas'}
            </p>
            <h1 className="break-words text-2xl font-bold leading-tight text-navy-900 sm:text-3xl">{member.display_name}</h1>
            <p className="mt-2 max-w-[65ch] whitespace-pre-wrap break-words text-sm text-text-body">
              {member.bio || 'Anggota ini belum menambahkan bio.'}
            </p>
            {isDoctor && !isSelf && !showChat && <p className="mt-2 text-xs text-text-muted">{CHAT_LOCKED_NOTE}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {isSelf ? (
            <>
              <button type="button" onClick={onToggleEditing} className={OUTLINE_ACTION}>{editing ? 'Batal ubah' : 'Ubah profil'}</button>
              <Link href={dashboardHref} className={PRIMARY_ACTION}>Dashboard</Link>
            </>
          ) : (
            <>
              <button type="button" onClick={() => void onToggleFollow()} className={OUTLINE_ACTION}>{member.viewer_is_following ? 'Mengikuti' : 'Ikuti'}</button>
              {isDoctor && <a href={`#${SCHEDULE_ANCHOR}`} className={PRIMARY_ACTION}>Jadwalkan konsultasi</a>}
              {showChat && (
                <Link href={viewer ? chatHref : `/masuk?redirect=${encodeURIComponent(chatHref)}`} className={OUTLINE_ACTION}>
                  <CommunityIcon name="comment" className="size-4" /> Chat
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
