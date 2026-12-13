'use client';

import { useState, type FormEvent } from 'react';
import {
  communityJson,
  communityRequest,
  type CommunityMember,
  type DoctorSlot,
} from '@/composition/community';
import type { CommunityFeedState } from './use-community-feed';

export function useCommunityRail(feed: CommunityFeedState) {
  const { loadFeed, load, feedTab, feedSort, profileName, profileBio, setMe, setProfileName, setProfileBio, setError } = feed;
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState<string | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<CommunityMember | null>(null);
  const [slots, setSlots] = useState<DoctorSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<DoctorSlot | null>(null);
  const [bookingNote, setBookingNote] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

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
      void loadFeed(feedTab, feedSort);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Profil gagal disimpan.');
    } finally {
      setProfileSaving(false);
    }
  }

  return {
    editingProfile, setEditingProfile, profileSaving, saveProfile, usernameDraft, setUsernameDraft, selectedDoctor, slots, selectedSlot,
    setSelectedSlot, bookingNote, setBookingNote, bookingBusy, openDoctor, followDoctor, book, cancelAppointment,
  };
}

export type CommunityRailState = ReturnType<typeof useCommunityRail>;
