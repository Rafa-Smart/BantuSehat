'use client';

import type { IRadarRepository } from '@/domain/repositories/radar-repository';
import { useState, useEffect, useMemo } from 'react';
import { RadarRepositoryImpl } from '@/composition/radar';
import { FindNearbyFacilitiesUseCase } from '@/domain/usecases/find-nearby-facilities';
import { SearchBpomMedicinesUseCase } from '@/domain/usecases/search-bpom-medicines';
import { GeocodeAddressUseCase } from '@/domain/usecases/geocode-address';
import { useRadarLocation } from './use-radar-location';
import { useRadarFacilities } from './use-radar-facilities';
import { useRadarMedicines } from './use-radar-medicines';

export interface RadarScreenProps {
  repository?: IRadarRepository;
  initialTab?: number;
  initialCoords?: { latitude: number; longitude: number };
  className?: string;
}

/** State dan efek layar radar: gabungan lokasi, fasilitas, obat BPOM, pengingat, dan tab. */
export function useRadarScreen({ repository, initialTab = 0, initialCoords }: RadarScreenProps) {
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

  const location = useRadarLocation(geocodeUseCase, initialCoords);
  const facilities = useRadarFacilities(findNearbyUseCase, location.coords);
  const medicines = useRadarMedicines({ searchMedicinesUseCase, activeTab });

  return { activeTab, setActiveTab, ...location, ...facilities, ...medicines };
}
