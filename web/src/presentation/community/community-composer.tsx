'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import Link from 'next/link';
import { MAX_POST_PHOTOS, MAX_POST_VIDEO_BYTES } from '@/composition/community';
import { CommunityAvatar } from './community-avatar';
import type { CommunityScreenState } from './use-community-screen';

export function CommunityComposer({ screen }: { screen: CommunityScreenState }) {
  const { me, setError } = screen.feed;
  const {
    composerOpen, publish, caption, setCaption, photos, setPhotos, video, setVideo, anonymous, setAnonymous, busy,
  } = screen.posting;

  return (
    <>
  {me && composerOpen ? (
    <form
      onSubmit={publish}
      className="community-composer mb-5 rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex items-center gap-3">
        <CommunityAvatar name={me.display_name} avatarUrl={me.avatar_url} className="h-10 w-10 bg-sky-100 text-navy-800" />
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
          {busy ? <><BusySkeleton /> Mengirim…</> : 'Terbitkan'}
        </button>
      </div>
    </form>
  ) : !me ? (
    <div className="community-signin mb-8 rounded-3xl border border-sky-100 bg-white p-6 text-text-body">
      Masuk untuk berbagi cerita dan berdiskusi.{' '}
      <Link href="/masuk" className="font-bold text-sky-700 underline">
        Masuk ke akun
      </Link>
    </div>
  ) : null}
    </>
  );
}
