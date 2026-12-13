'use client';

import type { IRadarRepository } from '@/domain/repositories/radar-repository';
import { useState, useEffect, useMemo, useCallback } from 'react';
import type { FacilityType, RadarNearbyResult } from '@/domain/entities/radar';
import { RadarRepositoryImpl } from '@/composition/radar';
import { FindNearbyFacilitiesUseCase } from '@/domain/usecases/find-nearby-facilities';
import { SearchBpomMedicinesUseCase } from '@/domain/usecases/search-bpom-medicines';
import { GeocodeAddressUseCase } from '@/domain/usecases/geocode-address';
import type { ReminderData } from '@/presentation/chat/reminder-suggestion-dialog';
import { useRadarLocation, type RadarCoords } from './use-radar-location';
import { useRadarMedicines } from './use-radar-medicines';

export interface RadarScreenProps {
  repository?: IRadarRepository;
  initialTab?: number;
  initialCoords?: { latitude: number; longitude: number };
  onScheduleReminder?: (data: ReminderData) => void;
  className?: string;
}

/** State dan efek layar radar: gabungan lokasi, fasilitas, obat BPOM, pengingat, dan tab. */
export function useRadarScreen({ repository, initialTab = 0, initialCoords, onScheduleReminder }: RadarScreenProps) {
  // UseCases initialized with repository
  const repo = useMemo(() => repository ?? new RadarRepositoryImpl(), [repository]);
  const findNearbyUseCase = useMemo(() => new FindNearbyFacilitiesUseCase(repo), [repo]);
  const searchMedicinesUseCase = useMemo(() => new SearchBpomMedicinesUseCase(repo), [repo]);
  const geocodeUseCase = useMemo(() => new GeocodeAddressUseCase(repo), [repo]);

  // Tab State: 0 = Faskes, 1 = Obat BPOM
  const [activeTab, setActiveTab] = useState<number>(initialTab);

  // Sync tab with URL search parameter (?tab=obat | ?tab=faskes)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam === 'obat' || tabParam === 'medicine' || tabParam === 'bpom') {
        setActiveTab(1);
      } else if (tabParam === 'faskes' || tabParam === 'fasilitas') {
        setActiveTab(0);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Facilities Filter & Query State
  const [selectedCategory, setSelectedCategory] = useState<FacilityType>('all');
  const [selectedRadiusKm, setSelectedRadiusKm] = useState<number>(5.0);
  const [onlyOpen24h, setOnlyOpen24h] = useState(false);
  const [onlyEmergency, setOnlyEmergency] = useState(false);
  // The first render happens before the geolocation effect starts. Keep the
  // loading state visible so the default coordinates are not mistaken for an
  // already-completed empty search.
  const [isLoadingFacilities, setIsLoadingFacilities] = useState(true);
  const [facilitiesResult, setFacilitiesResult] = useState<RadarNearbyResult | null>(null);
  const [facilitiesError, setFacilitiesError] = useState<string | null>(null);

  // Fetch facilities
  const loadFacilities = useCallback(
    async (lat: number, lng: number, radius: number, cat: FacilityType, open24h: boolean, emergency: boolean) => {
      setIsLoadingFacilities(true);
      setFacilitiesError(null);
      try {
        const res = await findNearbyUseCase.execute({
          latitude: lat,
          longitude: lng,
          radiusKm: radius,
          facilityType: cat === 'all' ? null : cat,
          onlyOpen24h: open24h,
          onlyEmergency: emergency,
        });
        setFacilitiesResult(res);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal memuat fasilitas kesehatan.';
        setFacilitiesError(msg);
      } finally {
        setIsLoadingFacilities(false);
      }
    },
    [findNearbyUseCase],
  );

  const medicines = useRadarMedicines({ searchMedicinesUseCase, activeTab, onScheduleReminder });

  const location = useRadarLocation({
    geocodeUseCase,
    initialCoords,
    onLoad: (c: RadarCoords) =>
      loadFacilities(c.latitude, c.longitude, selectedRadiusKm, selectedCategory, onlyOpen24h, onlyEmergency),
  });
  const { coords } = location;

  // Re-fetch facilities when filters change
  const handleCategoryChange = (cat: FacilityType) => {
    setSelectedCategory(cat);
    loadFacilities(coords.latitude, coords.longitude, selectedRadiusKm, cat, onlyOpen24h, onlyEmergency);
  };

  const handleRadiusChange = (radius: number) => {
    setSelectedRadiusKm(radius);
    loadFacilities(coords.latitude, coords.longitude, radius, selectedCategory, onlyOpen24h, onlyEmergency);
  };

  const handleOpen24hToggle = (val: boolean) => {
    setOnlyOpen24h(val);
    loadFacilities(coords.latitude, coords.longitude, selectedRadiusKm, selectedCategory, val, onlyEmergency);
  };

  const handleEmergencyToggle = (val: boolean) => {
    setOnlyEmergency(val);
    loadFacilities(coords.latitude, coords.longitude, selectedRadiusKm, selectedCategory, onlyOpen24h, val);
  };

  // Broaden search radius on empty state
  const handleBroadenRadius = () => {
    const nextRadius =
      selectedRadiusKm < 10 ? 10 : selectedRadiusKm < 25 ? 25 : selectedRadiusKm < 50 ? 50 : 50;
    setSelectedRadiusKm(nextRadius);
    loadFacilities(
      coords.latitude,
      coords.longitude,
      nextRadius,
      selectedCategory,
      onlyOpen24h,
      onlyEmergency,
    );
  };

  const facilities = facilitiesResult?.facilities ?? [];
  const emergencyFacility = facilitiesResult?.emergencyFacility;
  const recommendedMedicines = facilitiesResult?.recommendedMedicines ?? [];

  return {
    activeTab,
    setActiveTab,
    reminderToast: medicines.reminderToast,
    coords,
    isGpsActive: location.isGpsActive,
    locationName: location.locationName,
    isLocating: location.isLocating,
    isSearchingGeocode: location.isSearchingGeocode,
    geocodeError: location.geocodeError,
    selectedCategory,
    selectedRadiusKm,
    onlyOpen24h,
    onlyEmergency,
    isLoadingFacilities,
    facilitiesResult,
    facilitiesError,
    medicineQuery: medicines.medicineQuery,
    selectedDrugClass: medicines.selectedDrugClass,
    isSearchingMedicines: medicines.isSearchingMedicines,
    medicinesResult: medicines.medicinesResult,
    medicinesError: medicines.medicinesError,
    handleCategoryChange,
    handleRadiusChange,
    handleOpen24hToggle,
    handleEmergencyToggle,
    handleDetectCurrentLocation: location.handleDetectCurrentLocation,
    handleSearchManualLocation: location.handleSearchManualLocation,
    handleBroadenRadius,
    handleMedicineQueryChange: medicines.handleMedicineQueryChange,
    handleDrugClassChange: medicines.handleDrugClassChange,
    handleScheduleMedicineReminder: medicines.handleScheduleMedicineReminder,
    facilities,
    emergencyFacility,
    recommendedMedicines,
  };
}
