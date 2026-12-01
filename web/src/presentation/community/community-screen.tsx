'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  communityJson,
  communityRequest,
  formatAppointmentStatus,
  listCommunityPosts,
  listFollowedCommunityPosts,
  listLikedCommunityPosts,
  listSavedCommunityPosts,
  toggleCommunityPostLike,
  toggleCommunityPostSave,
  type Appointment,
  type CommunityMember,
  type CommunityPost,
  MAX_POST_PHOTOS,
  MAX_POST_VIDEO_BYTES,
  uploadPostPhotos,
  uploadPostVideo,
  type DoctorSlot,
  type FeedSort,
} from '@/data/community/community-api';
import { PostCard } from './post-card';
import { BrandMark } from '../components/brand-mark';
import { CommunityIcon, type CommunityIconName } from './community-icon';

const time = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

type FeedTab = 'all' | 'saved' | 'following' | 'liked';
const fetchFeed = (tab: FeedTab, sort: FeedSort) => {
  if (tab === 'saved') return listSavedCommunityPosts(30);
  if (tab === 'liked') return listLikedCommunityPosts(30);
  if (tab === 'following') return listFollowedCommunityPosts(30);
  return listCommunityPosts(sort, 30);
};

export function CommunityScreen() {
  const router = useRouter();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [doctors, setDoctors] = useState<CommunityMember[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [caption, setCaption] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [video, setVideo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedLoadFailed, setFeedLoadFailed] = useState(false);
  const [feedTab, setFeedTab] = useState<FeedTab>('all');
  const [view, setView] = useState<'for-you' | 'following' | 'saved' | 'liked'>('for-you');
  const [search, setSearch] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [feedSort, setFeedSort] = useState<FeedSort>('new');
  const [compactPosts, setCompactPosts] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<CommunityMember | null>(null);
  const [slots, setSlots] = useState<DoctorSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<DoctorSlot | null>(null);
  const [bookingNote, setBookingNote] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [activePost, setActivePost] = useState<string | null>(null);
  const openComposer = () => {
    if (!me) { router.push('/masuk'); return; }
    setComposerOpen(true);
    window.setTimeout(() => document.getElementById('community-caption')?.focus(), 0);
  };

  const loadFeed = useCallback(async (tab: FeedTab, sort: FeedSort) => {
    try {
      const nextPosts = await fetchFeed(tab, sort);
      setPosts(nextPosts);
      setFeedLoadFailed(false);
    } catch (cause) {
      setFeedLoadFailed(true);
      setError(cause instanceof Error ? cause.message : 'Feed belum dapat dimuat.');
    }
  }, []);

  const load = useCallback(async () => {
    const results = await Promise.allSettled([
      fetchFeed(feedTab, feedSort),
      communityRequest<CommunityMember[]>('/doctors'),
      communityRequest<CommunityMember>('/me'),
    ]);
    if (results[0].status === 'fulfilled') {
      setPosts(results[0].value);
      setFeedLoadFailed(false);
    } else {
      setFeedLoadFailed(true);
      setError(
        results[0].reason instanceof Error ? results[0].reason.message : 'Feed belum dapat dimuat.',
      );
    }
    if (results[1].status === 'fulfilled') setDoctors(results[1].value);
    if (results[2].status === 'fulfilled') {
      setMe(results[2].value);
      setProfileName(results[2].value.display_name);
      setProfileBio(results[2].value.bio ?? '');
      try {
        setAppointments(await communityRequest<Appointment[]>('/appointments'));
      } catch {
        /* Feed remains public. */
      }
    }
  }, [feedSort, feedTab]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!caption.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const post = await communityRequest<{ id: string }>(
        '/posts',
        communityJson('POST', { caption: caption.trim(), anonymous }),
      );
      if (photos.length || video) {
        try {
          if (photos.length) await uploadPostPhotos(post.id, photos);
          if (video) await uploadPostVideo(post.id, video);
        } catch (cause) {
          setCaption('');
          setPhotos([]);
          setVideo(null);
          setAnonymous(false);
          await loadFeed(feedTab, feedSort);
          setError(
            `Posting terkirim, tetapi media gagal diunggah: ${
              cause instanceof Error ? cause.message : 'coba lagi.'
            }`,
          );
          return;
        }
      }
      setCaption('');
      setPhotos([]);
      setVideo(null);
      setAnonymous(false);
      setComposerOpen(false);
      await loadFeed(feedTab, feedSort);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Posting gagal dikirim.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleLike(post: CommunityPost) {
    if (!me) {
      setError('Masuk untuk menyukai posting.');
      return;
    }
    const prevLiked = Boolean(post.viewer_liked);
    const nextLiked = !prevLiked;
    const prevCount = post.likes_count;
    setPosts((current) =>
      (feedTab === 'liked' && !nextLiked ? current.filter((item) => item.id !== post.id) : current).map((item) =>
        item.id === post.id
          ? {
              ...item,
              viewer_liked: nextLiked,
              likes_count: Math.max(0, prevCount + (nextLiked ? 1 : -1)),
            }
          : item,
      ),
    );
    try {
      await toggleCommunityPostLike(post.id, nextLiked);
    } catch (cause) {
      if (feedTab === 'liked') await loadFeed(feedTab, feedSort);
      else setPosts((current) => current.map((item) =>
        item.id === post.id ? { ...item, viewer_liked: prevLiked, likes_count: prevCount } : item,
      ));
      setError(cause instanceof Error ? cause.message : 'Masuk untuk menyukai posting.');
    }
  }

  async function handleToggleSave(post: CommunityPost) {
    if (!me) {
      setError('Masuk untuk menyimpan posting.');
      return;
    }
    const prevSaved = Boolean(post.viewer_saved);
    const nextSaved = !prevSaved;
    setPosts((current) =>
      feedTab === 'saved' && !nextSaved
        ? current.filter((item) => item.id !== post.id)
        : current.map((item) => (item.id === post.id ? { ...item, viewer_saved: nextSaved } : item)),
    );
    try {
      await toggleCommunityPostSave(post.id, nextSaved);
      setError(nextSaved ? 'Cerita disimpan.' : 'Cerita dihapus dari simpanan.');
    } catch (cause) {
      await loadFeed(feedTab, feedSort);
      setError(cause instanceof Error ? cause.message : 'Gagal memperbarui simpanan.');
    }
  }

  async function openDoctor(doctor: CommunityMember) {
    setSelectedDoctor(doctor);
    setSelectedSlot(null);
    setBookingNote('');
    setSlots([]);
    try {
      setSlots(await communityRequest<DoctorSlot[]>(`/doctors/${doctor.user_id}/slots`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Jadwal gagal dimuat.');
    }
  }

  async function followDoctor(doctor: CommunityMember) {
    try {
      await communityRequest(`/members/${doctor.user_id}/follow`, {
        method: doctor.viewer_is_following ? 'DELETE' : 'PUT',
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal mengubah ikuti.');
    }
  }

  async function book(slot: DoctorSlot) {
    if (bookingBusy) return;
    setBookingBusy(true);
    try {
      await communityRequest(
        '/appointments',
        communityJson('POST', { slot_id: slot.id, note: bookingNote.trim() }),
      );
      setSlots((current) => current.filter((item) => item.id !== slot.id));
      setSelectedSlot(null);
      setBookingNote('');
      await load();
      setError('Permintaan konsultasi terkirim. Dokter akan meninjau jadwal Anda.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Jadwal gagal dipesan.');
    } finally {
      setBookingBusy(false);
    }
  }

  async function cancelAppointment(id: string) {
    if (!window.confirm('Batalkan janji konsultasi ini?')) return;
    try {
      await communityRequest(`/appointments/${id}/action`, communityJson('POST', { action: 'cancel' }));
      await load();
      setError('Janji telah dibatalkan.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Janji gagal dibatalkan.');
    }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    try {
      await communityRequest(
        '/me',
        communityJson('PUT', { display_name: profileName.trim(), bio: profileBio.trim() }),
      );
      setEditingProfile(false);
      await load();
      setError('Profil komunitas tersimpan.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Profil gagal disimpan.');
    }
  }

  async function editPost(post: CommunityPost) {
    const nextCaption = window.prompt('Ubah cerita:', post.caption)?.trim();
    if (!nextCaption || nextCaption === post.caption) return;
    try {
      await communityRequest(`/posts/${post.id}`, communityJson('PATCH', { caption: nextCaption }));
      await loadFeed(feedTab, feedSort);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Cerita gagal diubah.');
    }
  }

  async function deletePost(post: CommunityPost) {
    if (!window.confirm('Hapus cerita ini secara permanen?')) return;
    try {
      await communityRequest(`/posts/${post.id}`, { method: 'DELETE' });
      await loadFeed(feedTab, feedSort);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Cerita gagal dihapus.');
    }
  }

  const visiblePosts = posts.filter((post) => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    return !query || `${post.caption} ${post.author.display_name}`.toLocaleLowerCase('id-ID').includes(query);
  });
  const profileHref = !me ? '/masuk' : me.role === 'doctor' || me.role === 'doctor_applicant' ? '/app/dokter' : '/app/pengaturan';
  const navItems: { label: string; icon: CommunityIconName; view?: typeof view; action?: () => void }[] = [
    { label: 'For You', icon: 'home', view: 'for-you' },
    { label: 'Yang kamu ikuti', icon: 'users', view: 'following' },
    { label: 'Buat posting', icon: 'plus', action: openComposer },
    { label: 'Posting tersimpan', icon: 'bookmark', view: 'saved' },
    { label: 'Posting disukai', icon: 'heart', view: 'liked' },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#f8fafb] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[76px] max-w-[1600px] items-center gap-3 px-4 sm:px-6 lg:gap-8 lg:px-8">
          <Link href="/" aria-label="BantuSehat beranda" className="flex shrink-0 items-center gap-2.5 text-xl font-bold tracking-tight text-navy-900"><BrandMark className="h-9 w-9" /><span className="hidden sm:inline">BantuSehat</span></Link>
          <label className="flex min-w-0 max-w-[720px] flex-1 items-center gap-3 rounded-full border border-slate-200 bg-slate-100 px-4 py-3 text-slate-500 focus-within:border-sky-500 focus-within:bg-white"><CommunityIcon name="search" className="shrink-0" /><span className="sr-only">Cari posting komunitas</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari di komunitas" className="min-w-0 w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500" /></label>
          <button type="button" onClick={openComposer} className="hidden shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-navy-900 hover:bg-slate-100 md:inline-flex"><CommunityIcon name="plus" /> Buat posting</button>
          <Link href={profileHref} aria-label={me ? `Buka dashboard ${me.display_name}` : 'Masuk ke akun'} title={me ? `Dashboard ${me.display_name}` : 'Masuk'} className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 font-bold text-teal-900 ring-2 ring-white shadow-sm">{me?.display_name[0]?.toUpperCase() ?? '?'}</Link>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1600px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_minmax(0,720px)] lg:gap-8 lg:px-8 xl:grid-cols-[240px_minmax(0,720px)_270px] xl:justify-between">
      <aside className="lg:sticky lg:top-[100px] lg:h-fit">
        <nav aria-label="Navigasi komunitas" className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-2 shadow-sm sm:grid-cols-3 lg:flex lg:flex-col lg:bg-transparent lg:p-0 lg:shadow-none">
          {navItems.map((item) => <button key={item.label} type="button" onClick={() => { if (item.action) item.action(); else if (item.view) { if (item.view !== 'for-you' && !me) { router.push('/masuk'); return; } setView(item.view); setFeedTab(item.view === 'for-you' ? 'all' : item.view); } }} aria-current={item.view === view ? 'page' : undefined} className={`flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 py-2.5 text-left text-xs font-semibold transition-colors sm:px-3 sm:text-sm lg:w-full ${item.view === view ? 'bg-teal-50 text-teal-900' : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'}`}><CommunityIcon name={item.icon} className="shrink-0" /><span>{item.label}</span></button>)}
        </nav>
        <p className="mt-6 hidden border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-500 lg:block">Ruang untuk berbagi pengalaman kesehatan. Jaga privasi Anda saat menulis cerita.</p>
      </aside>
      <div className="min-w-0">
        <div className="mb-5 flex items-end justify-between gap-3 border-b border-slate-200 pb-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Ruang bersama</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">Komunitas</h1></div><span className="hidden text-xs text-slate-500 sm:block">Berbagi cerita, saling mendukung</span></div>

        {me && composerOpen ? (
          <form
            onSubmit={publish}
            className="mb-5 rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-100 font-bold text-navy-800">
                {me.display_name[0]?.toUpperCase()}
              </div>
              <div>
                <p className="font-bold text-navy-900">Bagikan cerita</p>
                <p className="text-xs text-text-muted">Sebagai {me.display_name}</p>
              </div>
            </div>
            <label htmlFor="community-caption" className="sr-only">
              Tulis posting
            </label>
            <textarea
              id="community-caption"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              maxLength={3000}
              required
              placeholder="Apa yang ingin Anda bagikan hari ini?"
              className="min-h-28 w-full resize-y rounded-2xl border border-sky-100 bg-sky-50/40 p-4 text-navy-900 outline-none placeholder:text-text-muted focus:border-sky-500"
            />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label className="cursor-pointer rounded-full border border-sky-200 px-4 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-50">
                {photos.length ? `${photos.length} foto dipilih` : 'Tambah foto (maks 5)'}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => setPhotos(Array.from(event.target.files ?? []).slice(0, MAX_POST_PHOTOS))}
                />
              </label>
              <label className="cursor-pointer rounded-full border border-sky-200 px-4 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-50">
                {video ? video.name : 'Tambah video (maks 25 MB)'}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    if (file && file.size > MAX_POST_VIDEO_BYTES) {
                      setError('Video maksimal 25 MB.');
                      return;
                    }
                    setVideo(file);
                  }}
                />
              </label>
              {me.role !== 'doctor' && (
                <label className="flex items-center gap-2 text-sm text-text-body">
                  <input
                    type="checkbox"
                    checked={anonymous}
                    onChange={(event) => setAnonymous(event.target.checked)}
                    className="accent-sky-700"
                  />{' '}
                  Tampilkan anonim
                </label>
              )}
              <button
                disabled={busy}
                type="submit"
                className="ml-auto rounded-full bg-navy-900 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-navy-700 disabled:opacity-50"
              >
                {busy ? 'Mengirim…' : 'Terbitkan'}
              </button>
            </div>
          </form>
        ) : !me ? (
          <div className="mb-8 rounded-3xl border border-sky-100 bg-white p-6 text-text-body">
            Masuk untuk berbagi cerita dan berdiskusi.{' '}
            <Link href="/masuk" className="font-bold text-sky-700 underline">
              Masuk ke akun
            </Link>
          </div>
        ) : null}

        {error && (
          <p role="status" className="mb-5 rounded-2xl bg-sky-50 px-5 py-3 text-sm text-navy-800">
            {error}
          </p>
        )}

        <div className="space-y-4" aria-label="Feed komunitas">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-transparent px-1 py-2">
            <div className="flex flex-wrap items-center gap-1" aria-label="Filter dan urutan posting">
              <button
                type="button"
                onClick={() => {
                  setFeedTab('all');
                  setFeedSort('new');
                }}
                aria-pressed={feedTab === 'all' && feedSort === 'new'}
                className={`rounded-full px-3 py-2 text-xs font-bold ${
                  feedTab === 'all' && feedSort === 'new'
                    ? 'bg-sky-100 text-navy-900'
                    : 'text-text-muted hover:bg-sky-50'
                }`}
              >
                Baru
              </button>
              <button
                type="button"
                onClick={() => {
                  setFeedTab('all');
                  setFeedSort('hot');
                }}
                aria-pressed={feedTab === 'all' && feedSort === 'hot'}
                className={`rounded-full px-3 py-2 text-xs font-bold ${
                  feedTab === 'all' && feedSort === 'hot'
                    ? 'bg-sky-100 text-navy-900'
                    : 'text-text-muted hover:bg-sky-50'
                }`}
              >
                Hot
              </button>
              <button
                type="button"
                onClick={() => {
                  setFeedTab('all');
                  setFeedSort('top');
                }}
                aria-pressed={feedTab === 'all' && feedSort === 'top'}
                className={`rounded-full px-3 py-2 text-xs font-bold ${
                  feedTab === 'all' && feedSort === 'top'
                    ? 'bg-sky-100 text-navy-900'
                    : 'text-text-muted hover:bg-sky-50'
                }`}
              >
                Top
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCompactPosts((value) => !value)}
              aria-pressed={compactPosts}
              aria-label={compactPosts ? 'Tampilan kartu' : 'Tampilan ringkas'}
              title={compactPosts ? 'Tampilan kartu' : 'Tampilan ringkas'}
              className="flex h-9 w-9 items-center justify-center rounded-full text-sky-800 hover:bg-sky-50"
            >
              <CommunityIcon name={compactPosts ? 'grid' : 'list'} />
            </button>
          </div>

          {!feedLoadFailed && visiblePosts.length === 0 && (
            <div className="rounded-3xl bg-white p-8 text-center text-text-muted">
              {search.trim() ? 'Tidak ada posting yang cocok dengan pencarian.' : view === 'saved' ? 'Belum ada cerita yang disimpan.' : view === 'liked' ? 'Belum ada posting yang disukai di feed ini.' : view === 'following' ? 'Belum ada posting dari dokter yang kamu ikuti di feed ini.' : 'Belum ada cerita. Jadilah yang pertama berbagi.'}
            </div>
          )}

          {visiblePosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              me={me}
              compact={compactPosts}
              commentsOpen={activePost === post.id}
              onToggleComments={(postId) =>
                setActivePost((current) => (current === postId ? null : postId))
              }
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onEdit={editPost}
              onDelete={deletePost}
              onCommentCountChange={(postId, delta) =>
                setPosts((current) =>
                  current.map((item) =>
                    item.id === postId
                      ? { ...item, comments_count: Math.max(0, (item.comments_count ?? 0) + delta) }
                      : item,
                  ),
                )
              }
              onNotify={setError}
            />
          ))}
        </div>
      </div>

      <aside className="space-y-5 lg:col-start-2 xl:col-start-3 xl:row-start-1">
        <div className="rounded-[28px] bg-navy-900 p-6 text-white">
          <p className="text-sm font-bold text-sky-200">Konsultasi terarah</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight">Temukan dokter yang tepat.</h2>
          <p className="mt-3 text-sm leading-relaxed text-sky-100">
            Pilih jadwal dokter terverifikasi. Permintaan Anda bersifat privat.
          </p>
        </div>

        {me && (
          <div className="rounded-[28px] border border-sky-100 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-navy-900">Profil komunitas</h2>
              <button
                type="button"
                onClick={() => setEditingProfile((value) => !value)}
                className="text-xs font-bold text-sky-700"
              >
                {editingProfile ? 'Tutup' : 'Ubah'}
              </button>
            </div>
            {editingProfile ? (
              <form onSubmit={saveProfile} className="mt-4 space-y-3">
                <label className="block text-xs font-bold text-navy-900">
                  Nama tampilan
                  <input
                    value={profileName}
                    onChange={(event) => setProfileName(event.target.value)}
                    required
                    minLength={2}
                    maxLength={80}
                    className="mt-1 w-full rounded-xl border border-sky-200 p-2.5 text-sm"
                  />
                </label>
                <label className="block text-xs font-bold text-navy-900">
                  Bio
                  <textarea
                    value={profileBio}
                    onChange={(event) => setProfileBio(event.target.value)}
                    maxLength={500}
                    className="mt-1 min-h-20 w-full rounded-xl border border-sky-200 p-2.5 text-sm"
                  />
                </label>
                <button className="rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white">
                  Simpan
                </button>
              </form>
            ) : (
              <>
                <p className="mt-2 text-sm font-semibold text-navy-900">{me.display_name}</p>
                <p className="mt-1 text-sm text-text-muted">
                  {me.bio || 'Tambahkan bio singkat agar anggota lain mengenal Anda.'}
                </p>
              </>
            )}
          </div>
        )}

        {me && appointments.length > 0 && (
          <div className="rounded-[28px] border border-sky-100 bg-white p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-navy-900">Janji Anda</h2>
              <Link href="/app/konsultasi" className="text-xs font-bold text-sky-700 hover:underline">
                Lihat semua
              </Link>
            </div>
            {appointments.slice(0, 4).map((item) => (
              <div key={item.id} className="border-t border-sky-100 py-3 text-sm">
                <p className="font-semibold text-navy-900">
                  {item.doctor_name || 'Dokter Terverifikasi'}
                </p>
                <p className="text-xs text-text-muted">
                  {item.doctor_slots?.starts_at ? time(item.doctor_slots.starts_at) : 'Konsultasi dokter'}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-sky-800">
                  Status: {formatAppointmentStatus(item.status)}
                </p>
                {item.doctor_note && (
                  <p className="mt-1.5 rounded-xl bg-teal-50 px-2.5 py-1.5 text-xs text-teal-900">
                    Catatan dokter: {item.doctor_note}
                  </p>
                )}
                {item.status === 'confirmed' && (
                  <Link
                    href={`/app/konsultasi/${item.id}`}
                    className="mt-2 inline-block font-bold text-teal-800 underline"
                  >
                    Masuk video
                  </Link>
                )}
                {(item.status === 'requested' || item.status === 'confirmed') && (
                  <button
                    type="button"
                    onClick={() => void cancelAppointment(item.id)}
                    className="mt-2 block text-xs font-bold text-rose-700"
                  >
                    Batalkan janji
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="rounded-[28px] border border-sky-100 bg-white p-5">
          <h2 className="mb-4 text-lg font-bold text-navy-900">Direktori dokter</h2>
          {doctors.length === 0 && (
            <p className="text-sm text-text-muted">
              Belum ada dokter terverifikasi. Direktori akan tampil setelah admin menyetujui pengajuan.
            </p>
          )}
          {doctors.map((doctor) => (
            <div key={doctor.user_id} className="flex items-center gap-1 rounded-2xl p-2 hover:bg-sky-50">
              <button
                type="button"
                onClick={() => void openDoctor(doctor)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-50 font-bold text-teal-800">
                  {doctor.display_name[0]?.toUpperCase()}
                </span>
                <span className="min-w-0">
                  <strong className="block truncate text-sm text-navy-900">{doctor.display_name}</strong>
                  <small className="text-text-muted">{doctor.specialty || 'Dokter terverifikasi'}</small>
                </span>
              </button>
              <Link href={`/komunitas/anggota/${doctor.user_id}`} aria-label={`Profil ${doctor.display_name}`} className="rounded-full px-2 py-1 text-xs font-bold text-sky-700 hover:bg-sky-50">Profil</Link>
              {me && me.user_id !== doctor.user_id && (
                <button
                  type="button"
                  onClick={() => void followDoctor(doctor)}
                  className="rounded-full border border-sky-200 px-3 py-1.5 text-xs font-bold text-sky-700"
                >
                  {doctor.viewer_is_following ? 'Diikuti' : 'Ikuti'}
                </button>
              )}
            </div>
          ))}
        </div>

        {selectedDoctor && (
          <div className="rounded-[28px] border border-sky-100 bg-white p-5">
            <h3 className="font-bold text-navy-900">Jadwal {selectedDoctor.display_name}</h3>
            <p className="mt-1 text-sm text-text-muted">{selectedDoctor.bio}</p>
            <div className="mt-4 space-y-2">
              {slots.length === 0 && (
                <p className="text-sm text-text-muted">Belum ada jadwal tersedia.</p>
              )}
              {slots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSelectedSlot(slot)}
                  className={`flex w-full items-center justify-between rounded-xl p-3 text-left text-sm font-semibold ${
                    selectedSlot?.id === slot.id
                      ? 'bg-navy-900 text-white'
                      : 'bg-sky-50 text-navy-800 hover:bg-sky-100'
                  }`}
                >
                  <span>{time(slot.starts_at)}</span>
                  <span>{selectedSlot?.id === slot.id ? 'Dipilih' : 'Pilih'}</span>
                </button>
              ))}
            </div>
            {selectedSlot && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void book(selectedSlot);
                }}
                className="mt-4 space-y-3 border-t border-sky-100 pt-4"
              >
                <label className="block text-xs font-bold text-navy-900">
                  Keluhan atau topik konsultasi (opsional)
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={bookingNote}
                    onChange={(event) => setBookingNote(event.target.value)}
                    placeholder="Contoh: Demam 2 hari disertai pusing dan batuk ringan…"
                    className="mt-1.5 w-full rounded-xl border border-sky-200 bg-sky-50/40 p-2.5 text-sm font-normal text-navy-900 outline-none focus:border-sky-500"
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={bookingBusy}
                    className="flex-1 rounded-full bg-navy-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {bookingBusy ? 'Mengirim…' : 'Kirim Permintaan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSlot(null)}
                    className="rounded-full border border-sky-200 px-4 py-2.5 text-xs font-bold text-navy-900"
                  >
                    Batal
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </aside>
      </div>
    </div>
  );
}
