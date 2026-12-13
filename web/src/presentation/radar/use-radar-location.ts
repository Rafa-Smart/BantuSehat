'use client';

import { useState, useEffect } from 'react';
import type { GeocodeAddressUseCase } from '@/domain/usecases/geocode-address';

export interface RadarCoords {
  latitude: number;
  longitude: number;
}

export const DEFAULT_COORDS: RadarCoords = {
  latitude: -6.175392,
  longitude: 106.827153,
}; // Monas, Jakarta Pusat

interface UseRadarLocationOptions {
  geocodeUseCase: GeocodeAddressUseCase;
  initialCoords?: RadarCoords;
  /** Memuat ulang fasilitas untuk koordinat yang diberikan (memakai filter terkini). */
  onLoad: (coords: RadarCoords) => void;
}

/** State lokasi layar radar: GPS saat mount, deteksi ulang GPS, dan pencarian alamat manual. */
export function useRadarLocation({ geocodeUseCase, initialCoords, onLoad }: UseRadarLocationOptions) {
  const [coords, setCoords] = useState<RadarCoords>(initialCoords ?? DEFAULT_COORDS);
  const [isGpsActive, setIsGpsActive] = useState(false);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isSearchingGeocode, setIsSearchingGeocode] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

  // Detect GPS on mount
  useEffect(() => {
    let isCancelled = false;

    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (isCancelled) return;
          const newCoords = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          };
          setCoords(newCoords);
          setIsGpsActive(true);
          setLocationName(null);
          onLoad(newCoords);
        },
        () => {
          if (isCancelled) return;
          setIsGpsActive(false);
          onLoad(DEFAULT_COORDS);
        },
        { enableHighAccuracy: true, timeout: 5000 },
      );
    } else {
      setTimeout(() => {
        if (!isCancelled) {
          onLoad(DEFAULT_COORDS);
        }
      }, 0);
    }

    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-detect GPS manually
  const handleDetectCurrentLocation = () => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGeocodeError('Perangkat Anda tidak mendukung geolokasi GPS.');
      return;
    }
    setIsLocating(true);
    setGeocodeError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const newCoords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setCoords(newCoords);
        setIsGpsActive(true);
        setLocationName(null);
        onLoad(newCoords);
      },
      () => {
        setIsLocating(false);
        setGeocodeError('Izin akses lokasi ditolak. Aktifkan izin lokasi browser atau cari alamat manual.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  // Search manual geocode location
  const handleSearchManualLocation = async (query: string) => {
    setIsSearchingGeocode(true);
    setGeocodeError(null);
    try {
      const geo = await geocodeUseCase.execute(query);
      const newCoords = { latitude: geo.latitude, longitude: geo.longitude };
      setCoords(newCoords);
      setIsGpsActive(false);
      setLocationName(geo.displayName);
      onLoad(newCoords);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lokasi tidak ditemukan.';
      setGeocodeError(msg);
    } finally {
      setIsSearchingGeocode(false);
    }
  };

  return {
    coords,
    isGpsActive,
    locationName,
    isLocating,
    isSearchingGeocode,
    geocodeError,
    handleDetectCurrentLocation,
    handleSearchManualLocation,
  };
}
