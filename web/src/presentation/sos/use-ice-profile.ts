'use client';

import { useEffect, useState } from 'react';
import { MultiAccountVault } from '@/composition/account';
import { readIceProfile, saveIceProfile } from '@/composition/sos';
import {
  DEFAULT_ICE_PROFILE,
  type EmergencyIceProfile,
} from '@/domain/entities/emergency-ice';

export function useIceProfile() {
  const [patientKey, setPatientKey] = useState<string | null>(null);
  const [profile, setProfile] = useState<EmergencyIceProfile>(DEFAULT_ICE_PROFILE);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editForm, setEditForm] = useState<EmergencyIceProfile>(DEFAULT_ICE_PROFILE);

  // Load ICE Profile via data store on client
  useEffect(() => {
    let isCancelled = false;
    const timer = setTimeout(() => {
      if (isCancelled) return;
      const userId = new MultiAccountVault().getActiveAccount()?.userId ?? null;
      setPatientKey(userId);
      setProfile(readIceProfile(userId));
    }, 0);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const handleOpenEdit = () => {
    setEditForm({ ...profile });
    setIsEditingProfile(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = saveIceProfile(editForm, patientKey);
    setProfile(updated);
    setIsEditingProfile(false);
  };

  return {
    profile,
    isEditingProfile,
    setIsEditingProfile,
    editForm,
    setEditForm,
    handleOpenEdit,
    handleSaveEdit,
  };
}
