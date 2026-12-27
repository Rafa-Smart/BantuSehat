import Link from 'next/link';
import { useRef } from 'react';
import type { CommunityMember } from '@/composition/community';
import { CommunityAvatar } from './community-avatar';
import { CommunityIcon } from './community-icon';
import { CHAT_LOCKED_NOTE, SCHEDULE_ANCHOR } from './doctor-schedule-section';
import { useAvatarUpload } from './use-avatar-upload';

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const OUTLINE_ACTION = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/35 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/15 ${FOCUS}`;
const PRIMARY_ACTION = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-navy-900 transition-colors hover:bg-sky-100 ${FOCUS}`;

interface MemberProfileHeaderProps {
  member: CommunityMember;
  viewer: CommunityMember | null;
  editing: boolean;
  onToggleEditing: () => void;
  onToggleFollow: () => Promise<void>;
  onAvatarUpdated: (avatarUrl: string) => void;
}

/** Header profil, rata tengah seperti media sosial: foto, nama, bio, lalu jumlah pengikut/mengikuti. */
export function MemberProfileHeader({ member, viewer, editing, onToggleEditing, onToggleFollow, onAvatarUpdated }: MemberProfileHeaderProps) {
  const isSelf = viewer?.user_id === member.user_id;
  const isDoctor = member.role === 'doctor' && member.doctor_status === 'approved';
  const showChat = !isSelf && (!isDoctor || member.chat_allowed === true);
  const dashboardHref = viewer?.role === 'doctor' || viewer?.role === 'doctor_applicant' ? '/app/dokter' : '/app/pengaturan';
  const chatHref = `/app/chats?to=${encodeURIComponent(member.user_id)}`;
  const avatarInput = useRef<HTMLInputElement>(null);
  const { uploading, error: avatarError, handleFile } = useAvatarUpload(onAvatarUpdated);

  return (
    <header className="flex flex-col items-center rounded-[28px] bg-navy-900 p-6 text-center text-white sm:p-10">
      <Link href="/komunitas" className="self-start text-sm font-semibold text-sky-200 hover:text-white">← Komunitas</Link>

      <div className="relative mt-3">
        <CommunityAvatar name={member.display_name} avatarUrl={member.avatar_url} className="size-24 bg-white/15 text-4xl text-white ring-1 ring-white/25 sm:size-28" />
        {isSelf && (
          <>
            <button
              type="button"
              onClick={() => avatarInput.current?.click()}
              disabled={uploading}
              aria-label="Ganti foto profil"
              title="Ganti foto profil"
              className={`absolute bottom-0 right-0 grid size-9 place-items-center rounded-full bg-white text-navy-900 shadow-md transition-colors hover:bg-sky-100 disabled:opacity-60 ${FOCUS}`}
            >
              {uploading ? <span className="size-3.5 animate-spin rounded-full border-2 border-navy-900 border-t-transparent" /> : <CommunityIcon name="camera" className="size-4" />}
            </button>
            <input
              ref={avatarInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void handleFile(file);
              }}
            />
          </>
        )}
      </div>

      <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-xs font-semibold text-sky-100">
        {isDoctor ? `Dokter terverifikasi${member.specialty ? ` · ${member.specialty}` : ''}` : 'Anggota komunitas'}
      </p>
      <h1 className="mt-2 max-w-full break-words text-2xl font-bold leading-tight sm:text-3xl">{member.display_name}</h1>
      {member.username ? <p className="text-sm text-sky-200">@{member.username}</p> : null}
      <p className="mt-2 max-w-[48ch] whitespace-pre-wrap break-words text-sm leading-relaxed text-sky-100">
        {member.bio || 'Anggota ini belum menambahkan bio.'}
      </p>
      {avatarError && <p role="alert" className="mt-2 text-xs text-rose-200">{avatarError}</p>}

      <div className="mt-4 flex items-center gap-5 text-sm">
        <span><strong className="font-bold">{member.following_count ?? 0}</strong> <span className="text-sky-200">Mengikuti</span></span>
        <span><strong className="font-bold">{member.followers_count ?? 0}</strong> <span className="text-sky-200">Pengikut</span></span>
      </div>

      {isDoctor && !isSelf && !showChat && <p className="mt-3 max-w-[48ch] text-xs text-sky-200">{CHAT_LOCKED_NOTE}</p>}

      <div className="mt-5 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap sm:justify-center">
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
    </header>
  );
}
