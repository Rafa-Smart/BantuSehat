'use client';

import { useState } from 'react';
import { buildEmergencyShareMessage } from '@/domain/entities/emergency-share';
import { WorkspacePublicFrame } from '../workspace/workspace-public-frame';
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
    <div className="min-h-dvh bg-canvas-bg font-sans text-text-body">
      <WorkspacePublicFrame>
        <SosNavHero />
        <SosActions profile={ice.profile} onStartSos={() => setIsCountdownOpen(true)} />

        <div className="grid items-start gap-5 lg:grid-cols-2">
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
        </div>

        <div className="rounded-2xl border border-sky-200 bg-surface-pure p-4 sm:p-5">
          <EmergencyContactsManager />
        </div>

        <FirstAidGuides />
        <SosAndroidLocks />

        <p className="text-xs leading-relaxed text-text-muted">
          Data profil ICE disimpan secara privat pada penyimpanan lokal perangkat Anda (UU PDP No. 27/2022).
        </p>
      </WorkspacePublicFrame>

      {ice.isEditingProfile && (
        <IceEditModal
          editForm={ice.editForm}
          setEditForm={ice.setEditForm}
          onClose={() => ice.setIsEditingProfile(false)}
          onSubmit={ice.handleSaveEdit}
        />
      )}

      <SosCountdownModal
        open={isCountdownOpen}
        triggerSource="manual_sos"
        onClose={() => setIsCountdownOpen(false)}
      />
    </div>
  );
}
