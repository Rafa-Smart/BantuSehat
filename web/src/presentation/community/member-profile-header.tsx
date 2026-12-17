import Link from 'next/link';
import type { CommunityMember } from '@/composition/community';
import { WorkspacePageHeader, workspaceHeaderAction, workspacePrimaryAction } from '../workspace/workspace-page-header';
import { CommunityIcon } from './community-icon';
import { CHAT_LOCKED_NOTE, SCHEDULE_ANCHOR } from './doctor-schedule-section';

interface MemberProfileHeaderProps {
  member: CommunityMember;
  viewer: CommunityMember | null;
  editing: boolean;
  onToggleEditing: () => void;
  onToggleFollow: () => Promise<void>;
}

export function MemberProfileHeader({ member, viewer, editing, onToggleEditing, onToggleFollow }: MemberProfileHeaderProps) {
  const isSelf = viewer?.user_id === member.user_id;
  const isDoctor = member.role === 'doctor' && member.doctor_status === 'approved';
  const showChat = !isSelf && (!isDoctor || member.chat_allowed === true);
  const dashboardHref = viewer?.role === 'doctor' || viewer?.role === 'doctor_applicant' ? '/app/dokter' : '/app/pengaturan';
  const chatHref = `/app/chats?to=${encodeURIComponent(member.user_id)}`;

  return (
    <WorkspacePageHeader
      title={member.display_name}
      eyebrow={isDoctor ? `Dokter terverifikasi${member.specialty ? ` · ${member.specialty}` : ''}` : 'Anggota komunitas'}
      actions={
        <>
          <Link href="/komunitas" className={workspaceHeaderAction}>← Komunitas</Link>
          {isSelf ? (
            <>
              <button type="button" onClick={onToggleEditing} className={workspaceHeaderAction}>{editing ? 'Batal ubah' : 'Ubah profil'}</button>
              <Link href={dashboardHref} className={workspacePrimaryAction}>Dashboard</Link>
            </>
          ) : (
            <>
              <button type="button" onClick={() => void onToggleFollow()} className={workspaceHeaderAction}>{member.viewer_is_following ? 'Mengikuti' : 'Ikuti'}</button>
              {isDoctor && <a href={`#${SCHEDULE_ANCHOR}`} className={workspacePrimaryAction}>Jadwalkan konsultasi</a>}
              {showChat && (
                <Link href={viewer ? chatHref : `/masuk?redirect=${encodeURIComponent(chatHref)}`} className={workspaceHeaderAction}>
                  <CommunityIcon name="comment" className="size-4" /> Chat
                </Link>
              )}
            </>
          )}
        </>
      }
      details={
        <div className="flex gap-3 text-sm text-sky-100">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15 text-lg font-bold text-white">
            {member.display_name[0]?.toUpperCase() ?? 'A'}
          </span>
          <div className="min-w-0">
            <p className="max-w-[65ch] whitespace-pre-wrap break-words">{member.bio || 'Anggota ini belum menambahkan bio.'}</p>
            {isDoctor && !isSelf && !showChat && <p className="mt-2 text-xs">{CHAT_LOCKED_NOTE}</p>}
          </div>
        </div>
      }
    />
  );
}
