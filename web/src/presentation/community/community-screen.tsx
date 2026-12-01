'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  communityJson,
  communityRequest,
  listCommunityPosts,
  listSavedCommunityPosts,
  toggleCommunityPostLike,
  toggleCommunityPostSave,
  type Appointment,
  type CommunityMember,
  type CommunityPost,
  type DoctorSlot,
  type FeedSort,
} from '@/data/community/community-api';
import { PostCard } from './post-card';

const time = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export function CommunityScreen() {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [doctors, setDoctors] = useState<CommunityMember[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [caption, setCaption] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedLoadFailed, setFeedLoadFailed] = useState(false);
  const [feedTab, setFeedTab] = useState<'all' | 'saved'>('all');
  const [feedSort, setFeedSort] = useState<FeedSort>('new');
  const [compactPosts, setCompactPosts] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<CommunityMember | null>(null);
  const [slots, setSlots] = useState<DoctorSlot[]>([]);
  const [activePost, setActivePost] = useState<string | null>(null);

  const loadFeed = useCallback(async (tab: 'all' | 'saved', sort: FeedSort) => {
    try {
      const nextPosts =
        tab === 'saved' ? await listSavedCommunityPosts(30) : await listCommunityPosts(sort, 20);
      setPosts(nextPosts);
      setFeedLoadFailed(false);
    } catch (cause) {
      setFeedLoadFailed(true);
      setError(cause instanceof Error ? cause.message : 'Feed belum dapat dimuat.');
    }
  }, []);

  const load = useCallback(async () => {
    const results = await Promise.allSettled([
      feedTab === 'saved' ? listSavedCommunityPosts(30) : listCommunityPosts(feedSort, 20),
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
      if (photo) {
        const form = new FormData();
        form.append('photo', photo);
        try {
          await communityRequest(`/posts/${post.id}/photo`, { method: 'POST', body: form });
        } catch (cause) {
          setCaption('');
          setPhoto(null);
          setAnonymous(false);
          await loadFeed(feedTab, feedSort);
          setError(
            `Posting terkirim, tetapi foto gagal diunggah: ${
              cause instanceof Error ? cause.message : 'coba lagi.'
            }`,
          );
          return;
        }
      }
      setCaption('');
      setPhoto(null);
      setAnonymous(false);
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
      current.map((item) =>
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
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? { ...item, viewer_liked: prevLiked, likes_count: prevCount }
            : item,
        ),
      );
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
    try {
      await communityRequest('/appointments', communityJson('POST', { slot_id: slot.id, note: '' }));
      setSlots((current) => current.filter((item) => item.id !== slot.id));
      await load();
      setError('Permintaan konsultasi terkirim. Dokter akan meninjau jadwal Anda.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Jadwal gagal dipesan.');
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

  return (
    <div className="mx-auto grid max-w-[1120px] gap-6 px-4 pt-8 sm:px-6 lg:grid-cols-[minmax(0,680px)_300px] lg:justify-center lg:gap-7 lg:pt-10">
      <div className="mx-auto w-full min-w-0 max-w-[680px]">
        <div className="mb-10 max-w-[660px]">
          {me && (me.role === 'admin' || me.role === 'doctor' || me.role === 'doctor_applicant') && (
            <Link
              href={me.role === 'admin' ? '/app/admin' : '/app/dokter'}
              className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-navy-800"
            >
              ← Kembali ke {me.role === 'admin' ? 'Panel Admin' : 'Portal Dokter'}
            </Link>
          )}
          <p className="mb-3 text-sm font-bold text-sky-700">Ruang bersama BantuSehat</p>
          <h1 className="text-3xl font-bold leading-tight tracking-[-0.04em] text-navy-900 sm:text-4xl">
            Ruang komunitas BantuSehat
          </h1>
          <p className="mt-3 max-w-[55ch] text-sm leading-relaxed text-text-body">
            Berbagi pengalaman dan saling menguatkan. Hindari mengunggah identitas atau hasil pemeriksaan
            pribadi ke forum publik.
          </p>
        </div>

        {me ? (
          <form
            onSubmit={publish}
            className="mb-8 rounded-[28px] border border-sky-100 bg-white p-5 shadow-[0_18px_55px_rgba(29,83,101,0.07)] sm:p-7"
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
                {photo ? photo.name : 'Tambah foto'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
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
        ) : (
          <div className="mb-8 rounded-3xl border border-sky-100 bg-white p-6 text-text-body">
            Masuk untuk berbagi cerita dan berdiskusi.{' '}
            <Link href="/masuk" className="font-bold text-sky-700 underline">
              Masuk ke akun
            </Link>
          </div>
        )}

        {error && (
          <p role="status" className="mb-5 rounded-2xl bg-sky-50 px-5 py-3 text-sm text-navy-800">
            {error}
          </p>
        )}

        <div className="space-y-6" aria-label="Feed komunitas">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-100 bg-white px-3 py-2">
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
              {me && (
                <button
                  type="button"
                  onClick={() => setFeedTab('saved')}
                  aria-pressed={feedTab === 'saved'}
                  className={`rounded-full px-3 py-2 text-xs font-bold ${
                    feedTab === 'saved'
                      ? 'bg-teal-50 text-teal-900'
                      : 'text-text-muted hover:bg-sky-50'
                  }`}
                >
                  Tersimpan
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCompactPosts((value) => !value)}
              aria-pressed={compactPosts}
              className="rounded-full px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-50"
            >
              {compactPosts ? 'Tampilan kartu' : 'Tampilan ringkas'}
            </button>
          </div>

          {!feedLoadFailed && posts.length === 0 && (
            <div className="rounded-3xl bg-white p-8 text-center text-text-muted">
              {feedTab === 'saved'
                ? 'Belum ada cerita yang disimpan.'
                : 'Belum ada cerita. Jadilah yang pertama berbagi.'}
            </div>
          )}

          {posts.map((post) => (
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

      <aside className="space-y-5 lg:pt-10">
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
            <h2 className="mb-3 text-lg font-bold text-navy-900">Janji Anda</h2>
            {appointments.map((item) => (
              <div key={item.id} className="border-t border-sky-100 py-3 text-sm">
                <p className="font-semibold text-navy-900">
                  {item.doctor_slots?.starts_at ? time(item.doctor_slots.starts_at) : 'Konsultasi dokter'}
                </p>
                <p className="text-text-muted">Status: {item.status}</p>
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
                  onClick={() => void book(slot)}
                  className="flex w-full items-center justify-between rounded-xl bg-sky-50 p-3 text-left text-sm font-semibold text-navy-800 hover:bg-sky-100"
                >
                  <span>{time(slot.starts_at)}</span>
                  <span>Pilih</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
