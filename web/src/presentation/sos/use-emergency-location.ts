'use client';

import { useEffect, useState } from 'react';
import type { EmergencyShareCoords } from '@/domain/entities/emergency-share';

export function useEmergencyLocation() {
  const [coords, setCoords] = useState<EmergencyShareCoords | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [copiedCoords, setCopiedCoords] = useState(false);

  // Fetch live GPS location
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      let isCancelled = false;
      const timer = setTimeout(() => {
        if (isCancelled) return;
        setIsLocating(true);
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (isCancelled) return;
            setCoords({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: Math.round(pos.coords.accuracy),
            });
            setIsLocating(false);
          },
          () => {
            if (isCancelled) return;
            setLocationError('Izin lokasi belum diberikan. Aktifkan GPS untuk akurasi posisi ambulans.');
            setIsLocating(false);
          },
          { enableHighAccuracy: true, timeout: 8000 },
        );
      }, 0);

      return () => {
        isCancelled = true;
        clearTimeout(timer);
      };
    }
  }, []);

  const handleCopyCoords = async () => {
    if (!coords) return;
    const text = `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setCopiedCoords(true);
        setTimeout(() => setCopiedCoords(false), 2000);
      }
    } catch {
      // Fallback
    }
  };

  return { coords, isLocating, locationError, copiedCoords, handleCopyCoords };
}
