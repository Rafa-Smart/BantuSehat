'use client';

import { useState, type FormEvent } from 'react';
import {
  communityJson,
  communityRequest,
  type CommunityMember,
} from '@/composition/community';
import type { CommunityFeedState } from './use-community-feed';

export function useCommunityRail(feed: CommunityFeedState) {
  const { loadFeed, load, profileName, profileBio, setMe, setProfileName, setProfileBio, setError } = feed;
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState<string | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<CommunityMember | null>(null);

  const openDoctor = (doctor: CommunityMember) => setSelectedDoctor(doctor);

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
    if (profileSaving) return;
    setProfileSaving(true);
    try {
      let updated = await communityRequest<CommunityMember>(
        '/me',
        communityJson('PUT', { display_name: profileName.trim(), bio: profileBio.trim() }),
      );
      const wanted = usernameDraft?.trim().replace(/^@/, '').toLowerCase();
      if (wanted && wanted !== feed.me?.username) {
        updated = await communityRequest<CommunityMember>(
          '/me/username',
          communityJson('PUT', { username: wanted }),
        );
      }
      setUsernameDraft(null);
      setMe(updated);
      setProfileName(updated.display_name);
      setProfileBio(updated.bio ?? '');
      setEditingProfile(false);
      setError('Profil komunitas tersimpan.');
      void loadFeed();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Profil gagal disimpan.');
    } finally {
      setProfileSaving(false);
    }
  }

  return {
    editingProfile, setEditingProfile, profileSaving, saveProfile, usernameDraft, setUsernameDraft, selectedDoctor,
    openDoctor, followDoctor, cancelAppointment,
  };
}

export type CommunityRailState = ReturnType<typeof useCommunityRail>;
