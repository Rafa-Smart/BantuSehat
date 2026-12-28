'use client';

import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import Link from 'next/link';
import type { CommunityMember } from '@/composition/community';
import { CommunityAvatar } from './community-avatar';
import type { CommunityScreenState } from './use-community-screen';
import { useMemberSearch } from './use-member-search';

function roleLabel(member: CommunityMember): string {
  return member.role === 'doctor' ? member.specialty || 'Dokter terverifikasi' : 'Pasien';
}

export function CommunityMemberSearch({ screen }: { screen: CommunityScreenState }) {
  const { me } = screen.feed;
  const { openDoctor } = screen.rail;
  const search = useMemberSearch();
  if (!me) return null;

  return (
    <div className="rounded-[28px] border border-sky-100 bg-white p-5">
      <label htmlFor="member-search" className="mb-2 block text-lg font-bold text-navy-900">Cari anggota</label>
      <input
        id="member-search"
        type="search"
        value={search.query}
        onChange={(event) => search.setQuery(event.target.value)}
        placeholder="Nama atau @username"
        maxLength={40}
        className="w-full rounded-xl border border-sky-200 p-3.5 text-sm"
      />
      <p className="mt-2 text-sm text-text-muted">Ketik minimal 2 huruf nama atau username anggota, dokter maupun pasien.</p>
      <div className="mt-3 space-y-1" aria-live="polite">
        {search.status === 'loading' && <LoadingSkeleton variant="list" count={2} label="Mencari anggota" />}
        {search.status === 'error' && <p role="alert" className="text-sm text-rose-700">{search.error}</p>}
        {search.status === 'done' && search.results.length === 0 && (
          <p className="text-sm text-text-muted">Tidak ada anggota yang cocok.</p>
        )}
        {search.results.map((member) => (
          <div key={member.user_id} className="flex items-center gap-2 rounded-2xl p-1 hover:bg-sky-50">
            <Link
              href={`/komunitas/anggota/${encodeURIComponent(member.user_id)}`}
              aria-label={`Buka profil ${member.display_name}`}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-xl p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500"
            >
              <CommunityAvatar name={member.display_name} avatarUrl={member.avatar_url} className="h-9 w-9 shrink-0 bg-sky-100 text-navy-800" />
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-sm text-navy-900">{member.display_name}</strong>
                <small className="text-text-muted">@{member.username} · {roleLabel(member)}</small>
              </span>
            </Link>
            <Link href={`/app/chats?to=${encodeURIComponent(member.user_id)}`} className="rounded-full px-2 py-1 text-xs font-bold text-sky-700 hover:bg-sky-100">Chat</Link>
            {member.role === 'doctor' && (
              <button type="button" onClick={() => void openDoctor(member)} className="rounded-full border border-sky-200 px-3 py-1.5 text-xs font-bold text-sky-700">Jadwal</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
