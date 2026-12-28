'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { readSavedLocation, writeSavedLocation } from '@/composition/radar-saved-location';
import type { GeocodeAddressUseCase } from '@/domain/usecases/geocode-address';

export interface RadarCoords {
  latitude: number;
  longitude: number;
}

const GPS_WATCH_MS = 15000;
const GPS_GOOD_ENOUGH_METERS = 100;
/** Bacaan lebih kasar dari ini (Wi-Fi/IP) tidak dipakai: bisa meleset puluhan km. */
const GPS_MAX_USABLE_METERS = 3000;

const GPS_ERRORS: Record<number, string> = {
  1: 'Izin lokasi belum diberikan. Izinkan lokasi di browser atau cari kota/alamat.',
  2: 'Posisi perangkat belum tersedia. Aktifkan layanan lokasi atau cari kota/alamat.',
  3: 'Posisi perangkat belum ditemukan. Coba GPS lagi atau cari kota/alamat.',
  4: 'GPS di browser memerlukan HTTPS atau localhost. Cari kota/alamat untuk melanjutkan.',
  5: 'Posisi perangkat terlalu kasar (perkiraan Wi-Fi/jaringan) sehingga bisa meleset jauh. Aktifkan GPS atau cari kecamatan/alamat Anda.',
};

export function useRadarLocation(geocodeUseCase: GeocodeAddressUseCase, initialCoords?: RadarCoords) {
  const [coords, setCoords] = useState<RadarCoords | null>(initialCoords ?? null);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [pending, setPending] = useState<'gps' | 'address' | null>(initialCoords ? null : 'gps');
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const requests = useRef({ latest: 0 });

  /** Pembacaan pertama sering dari Wi-Fi/IP dan meleset jauh (mis. kota lain): pantau sebentar, pakai yang lebih tepat. */
  const refineWithWatch = useCallback((id: number, firstAccuracy: number, onGiveUp: () => void) => {
    if (typeof navigator.geolocation.watchPosition !== 'function') return onGiveUp();
    let best = firstAccuracy;
    let accepted = !(firstAccuracy > GPS_MAX_USABLE_METERS);
    let watchId = 0;
    const stop = () => {
      navigator.geolocation.clearWatch(watchId);
      window.clearTimeout(stopTimer);
      if (!accepted && id === requests.current.latest) onGiveUp();
    };
    const stopTimer = window.setTimeout(stop, GPS_WATCH_MS);
    watchId = navigator.geolocation.watchPosition(
      ({ coords: position }) => {
        if (id !== requests.current.latest) return stop();
        if (position.accuracy >= best) return;
        best = position.accuracy;
        if (best > GPS_MAX_USABLE_METERS) return;
        accepted = true;
        setCoords({ latitude: position.latitude, longitude: position.longitude });
        setAccuracyMeters(position.accuracy);
        setLocationName(null);
        setPending(null);
        if (position.accuracy <= GPS_GOOD_ENOUGH_METERS) stop();
      },
      stop,
      { enableHighAccuracy: true, timeout: GPS_WATCH_MS, maximumAge: 0 },
    );
  }, []);

  const handleDetectCurrentLocation = useCallback(() => {
    const id = ++requests.current.latest;
    writeSavedLocation(null);
    setPending('gps');
    setGeocodeError(null);

    const onError = (code: number) => {
      if (id !== requests.current.latest) return;
      setPending(null);
      setGeocodeError(GPS_ERRORS[code] ?? 'GPS tidak tersedia. Cari kota atau alamat untuk melanjutkan.');
    };

    if (window.isSecureContext === false) {
      onError(4);
      return;
    }
    if (!navigator.geolocation) {
      onError(0);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords: position }) => {
        if (id !== requests.current.latest) return;
        if (!(position.accuracy > GPS_MAX_USABLE_METERS)) {
          setCoords({ latitude: position.latitude, longitude: position.longitude });
          setAccuracyMeters(position.accuracy);
          setLocationName(null);
          setPending(null);
        }
        if (position.accuracy > GPS_GOOD_ENOUGH_METERS) {
          refineWithWatch(id, position.accuracy, () => onError(5));
        }
      },
      ({ code }) => onError(code),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }, [refineWithWatch]);

  useEffect(() => {
    const activeRequests = requests.current;
    const saved = initialCoords ? null : readSavedLocation();
    const timer = initialCoords
      ? undefined
      : window.setTimeout(() => {
          if (!saved) return handleDetectCurrentLocation();
          setCoords({ latitude: saved.latitude, longitude: saved.longitude });
          setLocationName(saved.name || null);
          setPending(null);
        }, 0);
    return () => {
      window.clearTimeout(timer);
      activeRequests.latest++;
    };
  }, [initialCoords, handleDetectCurrentLocation]);

  const handleSearchManualLocation = async (query: string) => {
    const id = ++requests.current.latest;
    setPending('address');
    setGeocodeError(null);
    try {
      const geo = await geocodeUseCase.execute(query);
      if (id !== requests.current.latest) return;
      setCoords({ latitude: geo.latitude, longitude: geo.longitude });
      setAccuracyMeters(null);
      setLocationName(geo.displayName);
      writeSavedLocation({ latitude: geo.latitude, longitude: geo.longitude, name: geo.displayName });
    } catch (error) {
      if (id !== requests.current.latest) return;
      setGeocodeError(error instanceof Error ? error.message : 'Lokasi tidak ditemukan.');
    } finally {
      if (id === requests.current.latest) setPending(null);
    }
  };

  return {
    coords,
    accuracyMeters,
    isGpsActive: accuracyMeters !== null,
    locationName,
    isLocating: pending === 'gps',
    isSearchingGeocode: pending === 'address',
    geocodeError,
    handleDetectCurrentLocation,
    handleSearchManualLocation,
  };
}
