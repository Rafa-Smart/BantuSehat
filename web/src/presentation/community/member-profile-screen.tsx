'use client';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import {
  communityJson, communityRequest, getCommunityMember, listCommunityMemberPosts,
  type CommunityMember, type CommunityPost,
} from '@/composition/community';
import { WorkspacePageHeader, workspaceHeaderAction } from '../workspace/workspace-page-header';
import { MemberProfileHeader } from './member-profile-header';
import { MemberPublicPosts } from './member-public-posts';
import { DoctorScheduleSection } from './doctor-schedule-section';

export function MemberProfileScreen({ memberId }: { memberId: string }) {
  const router = useRouter();
  const [member, setMember] = useState<CommunityMember | null>(null);
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([getCommunityMember(memberId), listCommunityMemberPosts(memberId), communityRequest<CommunityMember>('/me')])
      .then(([profile, feed, viewer]) => {
        if (cancelled) return;
        if (profile.status === 'fulfilled') { setMember(profile.value); setEditName(profile.value.display_name); setEditBio(profile.value.bio ?? ''); }
        else setError(profile.reason instanceof Error ? profile.reason.message : 'Profil tidak ditemukan.');
        if (feed.status === 'fulfilled') { setPosts(feed.value); setHasMore(feed.value.length === 20); }
        if (viewer.status === 'fulfilled') setMe(viewer.value);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [memberId]);

  async function toggleFollow() {
    if (!me) { router.push('/masuk'); return; }
    if (!member) return;
    const next = !member.viewer_is_following;
    setMember({ ...member, viewer_is_following: next });
    try {
      await communityRequest(`/members/${memberId}/follow`, { method: next ? 'PUT' : 'DELETE' });
    } catch (cause) {
      setMember({ ...member, viewer_is_following: !next });
      setError(cause instanceof Error ? cause.message : 'Gagal mengubah status ikuti.');
    }
  }

  async function loadMore() {
    const before = posts.at(-1)?.created_at;
    if (!before || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await listCommunityMemberPosts(memberId, before);
      setPosts((current) => [...current, ...next]);
      setHasMore(next.length === 20);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Posting berikutnya gagal dimuat.');
    } finally { setLoadingMore(false); }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!member || saving) return;
    setSaving(true);
    setError('');
    try {
      await communityRequest('/me', communityJson('PUT', { display_name: editName.trim(), bio: editBio.trim() }));
      setMember({ ...member, display_name: editName.trim(), bio: editBio.trim() });
      setEditing(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Profil gagal disimpan.');
    } finally { setSaving(false); }
  }

  if (loading || !member) {
    return (
      <>
        <WorkspacePageHeader
          title="Profil anggota komunitas"
          actions={<Link href="/komunitas" className={workspaceHeaderAction}>← Komunitas</Link>}
        />
        {loading ? (
          <LoadingSkeleton variant="page" label="Memuat profil anggota" className="mx-auto max-w-4xl" />
        ) : (
          <p role="alert" className="rounded-2xl border border-slate-200 bg-white p-5">{error || 'Profil tidak ditemukan.'}</p>
        )}
      </>
    );
  }

  const isSelf = me?.user_id === member.user_id;
  const isDoctor = member.role === 'doctor' && member.doctor_status === 'approved';

  return (
    <div className="space-y-5">
      <MemberProfileHeader
        member={member}
        viewer={me}
        editing={editing}
        onToggleEditing={() => setEditing((value) => !value)}
        onToggleFollow={toggleFollow}
      />
      {isSelf && editing && (
        <form onSubmit={(event) => void saveProfile(event)} className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <label className="block text-sm font-semibold text-navy-900">
            Nama tampilan
            <input value={editName} onChange={(event) => setEditName(event.target.value)} minLength={2} maxLength={80} required className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
          </label>
          <label className="block text-sm font-semibold text-navy-900">
            Bio
            <textarea value={editBio} onChange={(event) => setEditBio(event.target.value)} maxLength={500} className="mt-1 min-h-24 w-full rounded-xl border border-slate-200 p-3 text-sm" />
          </label>
          <button type="submit" disabled={saving} className="min-h-11 rounded-xl bg-navy-900 px-4 text-sm font-bold text-white disabled:opacity-50">
            {saving ? <><BusySkeleton /> Menyimpan…</> : 'Simpan profil'}
          </button>
        </form>
      )}
      {isDoctor && !isSelf && <DoctorScheduleSection doctor={member} signedIn={Boolean(me)} />}
      {error && <p role="status" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
      <MemberPublicPosts posts={posts} hasMore={hasMore} loadingMore={loadingMore} onLoadMore={loadMore} />
    </div>
  );
}
