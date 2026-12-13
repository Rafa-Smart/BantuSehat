'use client';

import { useState } from 'react';
import { buildEmergencyShareMessage } from '@/domain/entities/emergency-share';
import { EmergencyContactsManager } from './emergency-contacts-manager';
import { FirstAidGuides } from './first-aid-guides';
import { IceEditModal } from './ice-edit-modal';
import { IceProfileCard } from './ice-profile-card';
import { SosActions } from './sos-actions';
import { SosAndroidLocks } from './sos-android-locks';
import { SosCountdownModal } from './sos-countdown-modal';
import { SosLocationCard } from './sos-location-card';
import { SosNavHero } from './sos-nav-hero';
import { useEmergencyLocation } from './use-emergency-location';
import { useIceProfile } from './use-ice-profile';

export function EmergencySosScreen() {
  const ice = useIceProfile();
  const location = useEmergencyLocation();
  const [isCountdownOpen, setIsCountdownOpen] = useState(false);

  const emergencyShareMessage = buildEmergencyShareMessage(location.coords, ice.profile);
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(emergencyShareMessage)}`;
  const smsUrl = `sms:?body=${encodeURIComponent(emergencyShareMessage)}`;

  return (
    <div className="min-h-dvh bg-canvas-bg text-text-body px-4 py-6 sm:py-8 font-sans">
      <div className="max-w-2xl mx-auto space-y-6">
        <SosNavHero />
        <SosAndroidLocks />
        <SosActions profile={ice.profile} onStartSos={() => setIsCountdownOpen(true)} />
        <SosLocationCard
          coords={location.coords}
          isLocating={location.isLocating}
          locationError={location.locationError}
          copiedCoords={location.copiedCoords}
          whatsappUrl={whatsappUrl}
          smsUrl={smsUrl}
          onCopyCoords={() => void location.handleCopyCoords()}
        />
        <IceProfileCard profile={ice.profile} onEdit={ice.handleOpenEdit} />
        <FirstAidGuides />

        <div className="text-center text-xs text-slate-500 pt-2 pb-6 space-y-1">
          <p>
            Layanan Darurat HEALTY memfasilitasi panggilan ke Sentra Komunikasi 119 Kemenkes RI.
          </p>
          <p>
            Data profil ICE disimpan secara privat pada penyimpanan lokal perangkat Anda (UU PDP No. 27/2022).
          </p>
        </div>
      </div>

      {ice.isEditingProfile && (
        <IceEditModal
          editForm={ice.editForm}
          setEditForm={ice.setEditForm}
          onClose={() => ice.setIsEditingProfile(false)}
          onSubmit={ice.handleSaveEdit}
        />
      )}

      <div className="p-4 sm:p-5 rounded-3xl bg-surface-pure border border-sky-200">
        <EmergencyContactsManager />
      </div>

      <SosCountdownModal
        open={isCountdownOpen}
        triggerSource="manual_sos"
        onClose={() => setIsCountdownOpen(false)}
      />
    </div>
  );
}
