'use client';

import { useState } from 'react';

/** Keadaan dialog dan panel: parameter klinis, pengingat obat, drawer radar, dan konfirmasi konsultasi baru. */
export function useChatDialogs() {
  const [isParametersOpen, setIsParametersOpen] = useState(false);
  const [reminderTitle, setReminderTitle] = useState('');
  const [isReminderOpen, setIsReminderOpen] = useState(false);
  const [activeRadarMedicine, setActiveRadarMedicine] = useState<string | null>(null);
  const [isRadarDrawerOpen, setIsRadarDrawerOpen] = useState(false);
  const [isNewConsultationConfirmOpen, setIsNewConsultationConfirmOpen] = useState(false);
  const [isCrisisSosOpen, setIsCrisisSosOpen] = useState(false);

  const openReminder = (title: string) => {
    setReminderTitle(title);
    setIsReminderOpen(true);
  };

  const openRadar = (medicineName: string) => {
    setActiveRadarMedicine(medicineName);
    setIsRadarDrawerOpen(true);
  };

  return {
    isParametersOpen,
    setIsParametersOpen,
    reminderTitle,
    isReminderOpen,
    setIsReminderOpen,
    activeRadarMedicine,
    isRadarDrawerOpen,
    setIsRadarDrawerOpen,
    isNewConsultationConfirmOpen,
    setIsNewConsultationConfirmOpen,
    isCrisisSosOpen,
    setIsCrisisSosOpen,
    openReminder,
    openRadar,
  };
}
