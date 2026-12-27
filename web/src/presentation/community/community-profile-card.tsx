'use client';

import { useRef } from 'react';
import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { CommunityAvatar } from './community-avatar';
import { CommunityIcon } from './community-icon';
import { useAvatarUpload } from './use-avatar-upload';
import type { CommunityScreenState } from './use-community-screen';

export function CommunityProfileCard({ screen }: { screen: CommunityScreenState }) {
  const { me, setMe, profileName, setProfileName, profileBio, setProfileBio } = screen.feed;
  const { editingProfile, setEditingProfile, saveProfile, profileSaving, usernameDraft, setUsernameDraft } = screen.rail;
  const avatarInput = useRef<HTMLInputElement>(null);
  const { uploading, error: avatarError, handleFile } = useAvatarUpload(
    (avatarUrl) => me && setMe({ ...me, avatar_url: avatarUrl }),
  );
  if (!me) return null;

  return (
        <div className="rounded-[28px] border border-sky-100 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <CommunityAvatar name={me.display_name} avatarUrl={me.avatar_url} className="size-14 bg-sky-50 text-xl text-navy-900" />
              <button
                type="button"
                onClick={() => avatarInput.current?.click()}
                disabled={uploading}
                aria-label="Ganti foto profil"
                title="Ganti foto profil"
                className="absolute bottom-0 right-0 grid size-6 place-items-center rounded-full border border-sky-100 bg-white text-navy-900 shadow-sm disabled:opacity-60"
              >
                {uploading ? <span className="size-2.5 animate-spin rounded-full border-2 border-navy-900 border-t-transparent" /> : <CommunityIcon name="camera" className="size-3.5" />}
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
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-navy-900">Profil komunitas</h2>
              <button
                type="button"
                onClick={() => setEditingProfile((value) => !value)}
                className="text-xs font-bold text-sky-700"
              >
                {editingProfile ? 'Tutup' : 'Ubah'}
              </button>
            </div>
          </div>
          {avatarError && <p role="alert" className="mt-2 text-xs text-rose-700">{avatarError}</p>}
          {editingProfile ? (
            <form onSubmit={saveProfile} className="mt-4 space-y-3">
              <label className="block text-xs font-bold text-navy-900">
                Nama pengguna di komunitas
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
                Username (unik, untuk dicari anggota lain)
                <input
                  value={usernameDraft ?? me.username ?? ''}
                  onChange={(event) => setUsernameDraft(event.target.value)}
                  pattern="@?[a-z0-9_]{3,20}"
                  title="3-20 karakter: huruf kecil, angka, atau garis bawah"
                  maxLength={21}
                  className="mt-1 w-full rounded-xl border border-sky-200 p-2.5 text-sm"
                />
                <span className="mt-1 block text-[11px] font-normal text-text-muted">Dapat diganti sekali tiap 30 hari.</span>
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
              <button disabled={profileSaving} className="rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {profileSaving ? <><BusySkeleton /> Menyimpan…</> : 'Simpan'}
              </button>
            </form>
          ) : (
            <>
              <p className="mt-2 text-sm font-semibold text-navy-900">{me.display_name}</p>
              {me.username && <p className="text-xs font-semibold text-sky-700">@{me.username}</p>}
              <p className="mt-1 text-sm text-text-muted">
                {me.bio || 'Tambahkan bio singkat agar anggota lain mengenal Anda.'}
              </p>
            </>
          )}
        </div>
  );
}
