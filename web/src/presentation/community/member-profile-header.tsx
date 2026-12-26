import Link from 'next/link';
import type { CommunityMember } from '@/composition/community';
import { CommunityIcon } from './community-icon';
import { CHAT_LOCKED_NOTE, SCHEDULE_ANCHOR } from './doctor-schedule-section';

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const OUTLINE_ACTION = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/35 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/15 ${FOCUS}`;
const PRIMARY_ACTION = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-navy-900 transition-colors hover:bg-sky-100 ${FOCUS}`;

interface MemberProfileHeaderProps {
  member: CommunityMember;
  viewer: CommunityMember | null;
  editing: boolean;
  onToggleEditing: () => void;
  onToggleFollow: () => Promise<void>;
}

/** Header profil: satu-satunya header halaman (tanpa navbar situs di atasnya). */
export function MemberProfileHeader({ member, viewer, editing, onToggleEditing, onToggleFollow }: MemberProfileHeaderProps) {
  const isSelf = viewer?.user_id === member.user_id;
  const isDoctor = member.role === 'doctor' && member.doctor_status === 'approved';
  const showChat = !isSelf && (!isDoctor || member.chat_allowed === true);
  const dashboardHref = viewer?.role === 'doctor' || viewer?.role === 'doctor_applicant' ? '/app/dokter' : '/app/pengaturan';
  const chatHref = `/app/chats?to=${encodeURIComponent(member.user_id)}`;

  return (
    <header className="rounded-[28px] bg-navy-900 p-5 text-white sm:p-7">
      <Link href="/komunitas" className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-200 hover:text-white">← Komunitas</Link>
      <div className="mt-2 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white/15 text-3xl font-bold ring-1 ring-white/25">
            {member.display_name[0]?.toUpperCase() ?? 'A'}
          </span>
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-xs font-semibold text-sky-100">
              {isDoctor ? `Dokter terverifikasi${member.specialty ? ` · ${member.specialty}` : ''}` : 'Anggota komunitas'}
            </p>
            <h1 className="mt-2 break-words text-2xl font-bold leading-tight sm:text-3xl">{member.display_name}</h1>
            {member.username ? <p className="text-sm text-sky-200">@{member.username}</p> : null}
            <p className="mt-2 max-w-[65ch] whitespace-pre-wrap break-words text-sm leading-relaxed text-sky-100">
              {member.bio || 'Anggota ini belum menambahkan bio.'}
            </p>
            {isDoctor && !isSelf && !showChat && <p className="mt-2 text-xs text-sky-200">{CHAT_LOCKED_NOTE}</p>}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap sm:justify-end">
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
