'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { communityRequest, type Appointment, type CommunityMember } from '@/composition/community';

export function useCommunityDirectoryData() {
  const [doctors, setDoctors] = useState<CommunityMember[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState(false);
  const requests = useRef({ version: 0 });

  const loadDirectory = useCallback(async () => {
    const state = requests.current;
    const version = ++state.version;
    const isCurrent = () => version === state.version;
    setDirectoryLoading(true);
    setDirectoryError(false);

    const loadDoctors = async () => {
      try {
        const rows = await communityRequest<CommunityMember[]>('/doctors');
        if (isCurrent()) setDoctors(rows);
      } catch {
        if (isCurrent()) setDirectoryError(true);
      } finally {
        if (isCurrent()) setDirectoryLoading(false);
      }
    };

    const loadProfile = async () => {
      try {
        const member = await communityRequest<CommunityMember>('/me');
        if (!isCurrent()) return;
        setMe(member);
        setProfileName(member.display_name);
        setProfileBio(member.bio ?? '');
        const rows = await communityRequest<Appointment[]>('/appointments');
        if (isCurrent()) setAppointments(rows);
      } catch {
        // The directory and feed are also available to signed-out visitors.
      }
    };

    await Promise.all([loadDoctors(), loadProfile()]);
  }, []);

  useEffect(() => {
    const state = requests.current;
    const timer = window.setTimeout(() => void loadDirectory(), 0);
    return () => {
      window.clearTimeout(timer);
      state.version++;
    };
  }, [loadDirectory]);

  return {
    doctors, appointments, me, setMe, profileName, setProfileName, profileBio, setProfileBio,
    directoryLoading, directoryError, loadDirectory,
  };
}
