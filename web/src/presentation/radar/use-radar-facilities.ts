'use client';

import { useEffect, useMemo, useState } from 'react';
import type { FacilityType, RadarNearbyResult } from '@/domain/entities/radar';
import type { FindNearbyFacilitiesUseCase } from '@/domain/usecases/find-nearby-facilities';
import { RADAR_DEFAULT_RADIUS_KM, RADAR_RADIUS_OPTIONS } from '@/domain/radar/radius-ladder';
import type { RadarCoords } from './use-radar-location';

const NO_FACILITIES: RadarNearbyResult['facilities'] = [];

export function useRadarFacilities(
  findNearby: FindNearbyFacilitiesUseCase,
  coords: RadarCoords | null,
  initialRadiusKm: number = RADAR_DEFAULT_RADIUS_KM,
) {
  const [selectedCategory, setSelectedCategory] = useState<FacilityType>('all');
  const [selectedRadiusKm, setSelectedRadiusKm] = useState(initialRadiusKm);
  const [onlyOpen24h, setOnlyOpen24h] = useState(false);
  const [onlyEmergency, setOnlyEmergency] = useState(false);
  const [nameQuery, setNameQuery] = useState('');
  const [debouncedName, setDebouncedName] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedName(nameQuery.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [nameQuery]);

  const query = useMemo(() => coords && ({
    ...coords,
    radiusKm: selectedRadiusKm,
    facilityType: selectedCategory === 'all' ? null : selectedCategory,
    onlyOpen24h,
    onlyEmergency,
    nameQuery: debouncedName || null,
  }), [coords, selectedRadiusKm, selectedCategory, onlyOpen24h, onlyEmergency, debouncedName]);

  const [response, setResponse] = useState<{
    query: typeof query;
    retry: number;
    result: RadarNearbyResult | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!query) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const result = await findNearby.executeNearestFirst(query);
        if (!cancelled) setResponse({ query, retry, result, error: null });
      } catch (error) {
        if (cancelled) return;
        setResponse({
          query, retry, result: null,
          error: error instanceof Error ? error.message : 'Gagal memuat fasilitas kesehatan.',
        });
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [findNearby, query, retry]);

  const current = response?.query === query && response.retry === retry ? response : null;
  const facilitiesResult = current?.result ?? null;

  return {
    selectedCategory,
    selectedRadiusKm,
    onlyOpen24h,
    onlyEmergency,
    nameQuery,
    handleNameQueryChange: setNameQuery,
    isLoadingFacilities: query !== null && current === null,
    facilitiesResult,
    facilitiesError: current?.error ?? null,
    facilities: facilitiesResult?.facilities ?? NO_FACILITIES,
    expandedRadiusKm:
      facilitiesResult && facilitiesResult.radiusKm > selectedRadiusKm ? facilitiesResult.radiusKm : null,
    emergencyFacility: facilitiesResult?.emergencyFacility,
    recommendedMedicines: facilitiesResult?.recommendedMedicines ?? [],
    dataWarnings: facilitiesResult?.dataWarnings ?? [],
    handleCategoryChange: setSelectedCategory,
    handleRadiusChange: setSelectedRadiusKm,
    handleOpen24hToggle: setOnlyOpen24h,
    handleEmergencyToggle: setOnlyEmergency,
    handleRetryFacilities: () => setRetry((count) => count + 1),
    handleBroadenRadius: () => setSelectedRadiusKm((radius) =>
      RADAR_RADIUS_OPTIONS.find((next) => next > radius) ?? radius),
  };
}
