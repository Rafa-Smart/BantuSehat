'use client';

import { useState } from 'react';
import { buildEmergencyShareMessage } from '@/domain/entities/emergency-share';
import { WorkspacePublicFrame } from '../workspace/workspace-public-frame';
import { EmergencyContactsManager } from './emergency-contacts-manager';
import { FirstAidGuides } from './first-aid-guides';
import { IceEditModal } from './ice-edit-modal';
import { SosActions } from './sos-actions';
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

        <SosLocationCard
          coords={location.coords}
          isLocating={location.isLocating}
          locationError={location.locationError}
          copiedCoords={location.copiedCoords}
          whatsappUrl={whatsappUrl}
          smsUrl={smsUrl}
          onCopyCoords={() => void location.handleCopyCoords()}
        />

        <div className="rounded-2xl border border-sky-200 bg-surface-pure p-4 sm:p-5">
          <EmergencyContactsManager />
        </div>

        <FirstAidGuides />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-surface-pure p-4 text-sm leading-relaxed text-text-muted">
          <p>Data profil ICE disimpan secara privat pada penyimpanan lokal perangkat Anda (UU PDP No. 27/2022).</p>
          <button
            type="button"
            onClick={ice.handleOpenEdit}
            className="shrink-0 rounded-xl border border-sky-200 bg-sky-100 px-3.5 py-2 text-sm font-bold text-sky-700 transition hover:bg-sky-200 hover:text-navy-900"
          >
            Ubah Data ICE
          </button>
        </div>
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
