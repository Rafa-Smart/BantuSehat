'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import {
  communityJson, communityRequest, getCommunityMember, listCommunityMemberPosts,
  type CommunityMember, type CommunityPost,
} from '@/data/community/community-api';
import { CommunityIcon } from './community-icon';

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

  if (loading) return <LoadingSkeleton variant="page" label="Memuat profil anggota" className="mx-auto max-w-4xl px-4 py-8" />;
  if (!member) return <div className="mx-auto max-w-4xl px-4 py-16 text-center"><p role="alert">{error || 'Profil tidak ditemukan.'}</p><Link href="/komunitas" className="mt-4 inline-block text-sky-700 underline">Kembali ke komunitas</Link></div>;

  const isSelf = me?.user_id === member.user_id;
  const dashboardProfile = me?.role === 'doctor' || me?.role === 'doctor_applicant' ? '/app/dokter' : '/app/pengaturan';
  return (
    <div className="min-h-[100dvh] bg-[#f8fafb] px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-[900px]">
        <Link href="/komunitas" className="text-sm font-semibold text-sky-700 hover:underline">← Komunitas</Link>
        <section className="mt-5 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
          <div className="h-28 bg-gradient-to-r from-[#093b4d] via-[#087c82] to-[#92ddd2] sm:h-40" />
          <div className="px-5 pb-6 sm:px-8">
            <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-teal-100 text-3xl font-extrabold text-teal-900 shadow-sm sm:h-24 sm:w-24">{member.display_name[0]?.toUpperCase() ?? 'A'}</div>
              <div className="flex flex-wrap gap-2 pb-1">
                {isSelf ? <><button type="button" onClick={() => setEditing((value) => !value)} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-navy-900 hover:bg-slate-50">{editing ? 'Batal ubah' : 'Ubah profil'}</button><Link href={dashboardProfile} className="rounded-full bg-navy-900 px-4 py-2 text-sm font-bold text-white hover:bg-navy-700">Dashboard</Link></> : <>
                  <button type="button" onClick={() => void toggleFollow()} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-navy-900 hover:bg-slate-50">{member.viewer_is_following ? 'Mengikuti' : 'Ikuti'}</button>
                  <Link href={me ? `/app/chats?to=${encodeURIComponent(member.user_id)}` : `/masuk?redirect=${encodeURIComponent(`/app/chats?to=${member.user_id}`)}`} className="inline-flex items-center gap-2 rounded-full bg-navy-900 px-4 py-2 text-sm font-bold text-white hover:bg-navy-700"><CommunityIcon name="comment" className="h-4 w-4" /> Chat</Link>
                </>}
              </div>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold text-navy-900 sm:text-3xl">{member.display_name}</h1>
            {member.role === 'doctor' && member.doctor_status === 'approved' && <p className="mt-1 text-sm font-bold text-teal-700">Dokter terverifikasi{member.specialty ? ` · ${member.specialty}` : ''}</p>}
            <p className="mt-3 max-w-[65ch] whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{member.bio || 'Anggota ini belum menambahkan bio.'}</p>
            {isSelf && editing && <form onSubmit={(event) => void saveProfile(event)} className="mt-5 max-w-lg space-y-3 rounded-2xl bg-slate-50 p-4"><label className="block text-xs font-bold text-navy-900">Nama tampilan<input value={editName} onChange={(event) => setEditName(event.target.value)} minLength={2} maxLength={80} required className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500" /></label><label className="block text-xs font-bold text-navy-900">Bio<textarea value={editBio} onChange={(event) => setEditBio(event.target.value)} maxLength={500} className="mt-1 min-h-24 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500" /></label><button type="submit" disabled={saving} className="rounded-full bg-teal-700 px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? 'Menyimpan…' : 'Simpan profil'}</button></form>}
          </div>
        </section>
        {error && <p role="status" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
        <div className="mt-8 border-b border-slate-200 pb-3"><h2 className="text-lg font-bold text-navy-900">Posting publik</h2><p className="text-xs text-slate-500">Posting anonim tidak ditampilkan di profil.</p></div>
        <div className="mt-4 space-y-4">
          {posts.length === 0 && <p className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">Belum ada posting publik.</p>}
          {posts.map((post) => <article key={post.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><Link href={`/komunitas/${post.id}`} className="block"><time className="text-xs text-slate-500">{new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(post.created_at))}</time><p className="mt-2 whitespace-pre-wrap break-words text-slate-800">{post.caption}</p>{post.image_url && <Image src={post.image_url} alt="Foto posting" width={1000} height={600} unoptimized className="mt-4 max-h-[420px] w-full rounded-xl bg-slate-50 object-contain" />}<div className="mt-4 flex gap-5 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-500"><span>♥ {post.likes_count}</span><span>◌ {post.comments_count ?? 0}</span><span className="ml-auto text-sky-700">Lihat diskusi →</span></div></Link></article>)}
          {hasMore && <button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="w-full rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-navy-900 hover:bg-slate-50 disabled:opacity-50">{loadingMore ? 'Memuat…' : 'Muat posting lainnya'}</button>}
        </div>
      </div>
    </div>
  );
}
