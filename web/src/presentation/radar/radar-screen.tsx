'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type {
  BpomMedicine,
  FacilityType,
  RadarNearbyResult,
} from '@/domain/entities/radar';
import type { IRadarRepository } from '@/domain/repositories/radar-repository';
import { RadarRepositoryImpl } from '@/data/radar/radar-repository-impl';
import { scheduleLocalReminder } from '@/data/reminders/local-reminder-store';
import { FindNearbyFacilitiesUseCase } from '@/domain/usecases/find-nearby-facilities';
import { SearchBpomMedicinesUseCase } from '@/domain/usecases/search-bpom-medicines';
import { GeocodeAddressUseCase } from '@/domain/usecases/geocode-address';
import { RadarHeader } from './radar-header';
import { RadarSegmentedControl } from './radar-segmented-control';
import { RadarCategoryChips } from './radar-category-chips';
import { RadarLocationBanner } from './radar-location-banner';
import { EmergencyFacilityBanner } from './emergency-facility-banner';
import { FacilityCard } from './facility-card';
import { MedicineSearchBar, type DrugClassFilter } from './medicine-search-bar';
import { MedicineCard } from './medicine-card';
import type { ReminderData } from '@/presentation/chat/reminder-suggestion-dialog';
import { UiGlyph } from '../components/ui-glyph';
import { FacilityMapView } from './facility-map-view';
import './radar-screen.css';

export interface RadarScreenProps {
  repository?: IRadarRepository;
  initialTab?: number;
  initialCoords?: { latitude: number; longitude: number };
  onScheduleReminder?: (data: ReminderData) => void;
  className?: string;
}

const DEFAULT_COORDS = {
  latitude: -6.175392,
  longitude: 106.827153,
}; // Monas, Jakarta Pusat

export function RadarScreen({
  repository,
  initialTab = 0,
  initialCoords,
  onScheduleReminder,
  className = '',
}: RadarScreenProps) {
  // UseCases initialized with repository
  const repo = useMemo(() => repository ?? new RadarRepositoryImpl(), [repository]);
  const findNearbyUseCase = useMemo(() => new FindNearbyFacilitiesUseCase(repo), [repo]);
  const searchMedicinesUseCase = useMemo(() => new SearchBpomMedicinesUseCase(repo), [repo]);
  const geocodeUseCase = useMemo(() => new GeocodeAddressUseCase(repo), [repo]);

  // Tab State: 0 = Faskes, 1 = Obat BPOM
  const [activeTab, setActiveTab] = useState<number>(initialTab);

  // Toast Feedback State
  const [reminderToast, setReminderToast] = useState<string | null>(null);

  const showReminderToast = (msg: string) => {
    setReminderToast(msg);
    setTimeout(() => {
      setReminderToast(null);
    }, 3500);
  };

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

  // Location State
  const [coords, setCoords] = useState(initialCoords ?? DEFAULT_COORDS);
  const [isGpsActive, setIsGpsActive] = useState(false);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isSearchingGeocode, setIsSearchingGeocode] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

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

  // Medicine Search State
  const [medicineQuery, setMedicineQuery] = useState('');
  const [selectedDrugClass, setSelectedDrugClass] = useState<DrugClassFilter>(null);
  const [isSearchingMedicines, setIsSearchingMedicines] = useState(false);
  const [medicinesResult, setMedicinesResult] = useState<{
    query: string;
    totalFound: number;
    items: BpomMedicine[];
  } | null>(null);
  const [medicinesError, setMedicinesError] = useState<string | null>(null);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const medicineTabInitialized = useRef(false);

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

  // Fetch medicines (empty query loads full verified catalog)
  const searchMedicines = useCallback(
    async (q: string, drugClassFilter: DrugClassFilter) => {
      const trimmed = q.trim();
      setIsSearchingMedicines(true);
      setMedicinesError(null);
      try {
        const res = await searchMedicinesUseCase.execute({
          query: trimmed,
          limit: 50,
          drugClass: drugClassFilter,
        });
        setMedicinesResult(res);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal mencari obat pada katalog BPOM.';
        setMedicinesError(msg);
      } finally {
        setIsSearchingMedicines(false);
      }
    },
    [searchMedicinesUseCase],
  );

  // Load full verified medicine catalog immediately when user opens the Obat tab.
  useEffect(() => {
    if (activeTab !== 1 || medicineTabInitialized.current) return;
    medicineTabInitialized.current = true;
    void searchMedicines('', selectedDrugClass);
  }, [activeTab, searchMedicines, selectedDrugClass]);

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
          loadFacilities(
            newCoords.latitude,
            newCoords.longitude,
            selectedRadiusKm,
            selectedCategory,
            onlyOpen24h,
            onlyEmergency,
          );
        },
        () => {
          if (isCancelled) return;
          setIsGpsActive(false);
          loadFacilities(
            DEFAULT_COORDS.latitude,
            DEFAULT_COORDS.longitude,
            selectedRadiusKm,
            selectedCategory,
            onlyOpen24h,
            onlyEmergency,
          );
        },
        { enableHighAccuracy: true, timeout: 5000 },
      );
    } else {
      setTimeout(() => {
        if (!isCancelled) {
          loadFacilities(
            DEFAULT_COORDS.latitude,
            DEFAULT_COORDS.longitude,
            selectedRadiusKm,
            selectedCategory,
            onlyOpen24h,
            onlyEmergency,
          );
        }
      }, 0);
    }

    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        loadFacilities(
          newCoords.latitude,
          newCoords.longitude,
          selectedRadiusKm,
          selectedCategory,
          onlyOpen24h,
          onlyEmergency,
        );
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
      loadFacilities(
        newCoords.latitude,
        newCoords.longitude,
        selectedRadiusKm,
        selectedCategory,
        onlyOpen24h,
        onlyEmergency,
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lokasi tidak ditemukan.';
      setGeocodeError(msg);
    } finally {
      setIsSearchingGeocode(false);
    }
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

  // Handle medicine query changes with debounce
  const handleMedicineQueryChange = (q: string) => {
    setMedicineQuery(q);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      searchMedicines(q, selectedDrugClass);
    }, q.trim().length === 0 ? 150 : 350);
  };

  // Handle drug class filter changes
  const handleDrugClassChange = (cls: DrugClassFilter) => {
    setSelectedDrugClass(cls);
    searchMedicines(medicineQuery, cls);
  };

  // Handle medicine reminder scheduling
  const handleScheduleMedicineReminder = (med: BpomMedicine) => {
    const today = new Date().toISOString().split('T')[0] ?? '';
    const reminderData: ReminderData = {
      title: `Minum ${med.genericName}`,
      type: 'medication',
      times: ['08:00', '13:00', '19:00'],
      startDate: today,
      instructions: med.standardDosage || 'Sesuai anjuran resep/label kemasan',
    };

    if (onScheduleReminder) {
      onScheduleReminder(reminderData);
    } else {
      try {
        scheduleLocalReminder(reminderData);
      } catch {
        // Storage unavailable
      }
    }
    showReminderToast(`Pengingat "${reminderData.title}" berhasil ditambahkan ke jadwal.`);
  };

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const facilities = facilitiesResult?.facilities ?? [];
  const emergencyFacility = facilitiesResult?.emergencyFacility;
  const recommendedMedicines = facilitiesResult?.recommendedMedicines ?? [];

  return (
    <div className={`radar-page ${className}`}>
      {/* Toast Feedback */}
      {reminderToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#1E293B] text-white text-xs sm:text-sm font-semibold shadow-xl animate-in fade-in slide-in-from-top duration-200"
        >
          {reminderToast}
        </div>
      )}

      {/* Header */}
      <RadarHeader />

      {/* Segmented Tab Control */}
      <div className="radar-mode-panel">
        <div className="radar-mode-panel__heading">
          <div>
            <span className="radar-section-label">JELAJAHI RADAR</span>
            <h2>Yang ingin Anda cari</h2>
          </div>
          <p>Lihat layanan kesehatan di sekitar lokasi atau periksa informasi obat.</p>
        </div>
        <RadarSegmentedControl
          selectedIndex={activeTab}
          onChanged={setActiveTab}
          facilitiesCount={facilitiesResult ? facilities.length : undefined}
          medicinesCount={medicinesResult ? medicinesResult.items.length : undefined}
        />
      </div>

      {/* TAB 0: RADAR FASKES */}
      {activeTab === 0 && (
        <div className="radar-content">
          {/* Location Banner */}
          <RadarLocationBanner
            className="radar-location"
            isGpsActive={isGpsActive}
            latitude={coords.latitude}
            longitude={coords.longitude}
            locationName={locationName}
            isLocating={isLocating}
            isSearchingGeocode={isSearchingGeocode}
            geocodeError={geocodeError}
            onDetectCurrentLocation={handleDetectCurrentLocation}
            onSearchManualLocation={handleSearchManualLocation}
          />

          {/* Category Chips & Filter Controls */}
          <RadarCategoryChips
            className="radar-filters-panel"
            selectedCategory={selectedCategory}
            onSelectCategory={handleCategoryChange}
            selectedRadiusKm={selectedRadiusKm}
            onSelectRadiusKm={handleRadiusChange}
            onlyOpen24h={onlyOpen24h}
            onToggleOpen24h={handleOpen24hToggle}
            onlyEmergency={onlyEmergency}
            onToggleEmergency={handleEmergencyToggle}
            disabled={isLoadingFacilities}
          />

          {/* Loading Skeleton */}
          {isLoadingFacilities && (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 animate-pulse"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-24 h-5 rounded-full bg-slate-200" />
                    <div className="w-16 h-5 rounded-full bg-slate-200" />
                  </div>
                  <div className="w-2/3 h-6 rounded-md bg-slate-200" />
                  <div className="w-full h-4 rounded-md bg-slate-200" />
                </div>
              ))}
            </div>
          )}

          {/* Error Banner */}
          {facilitiesError && !isLoadingFacilities && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-red-800 text-xs sm:text-sm">
              <p className="font-bold">Gagal memuat fasilitas kesehatan:</p>
              <p className="mt-0.5">{facilitiesError}</p>
            </div>
          )}

          {/* Emergency Facility Banner */}
          {!isLoadingFacilities && emergencyFacility && (
            <EmergencyFacilityBanner facility={emergencyFacility} />
          )}

          {!isLoadingFacilities && <FacilityMapView latitude={coords.latitude} longitude={coords.longitude} facilities={facilities} />}

          {/* Facilities List */}
          {!isLoadingFacilities && facilities.length > 0 && (
            <div className="radar-results-list">
              <div className="radar-results-list__heading flex items-center justify-between text-xs text-text-muted px-1">
                <span className="font-bold uppercase tracking-wider">
                  {`Ditemukan ${facilities.length} Fasilitas Kesehatan`}
                </span>
                <span>{`Radius ${selectedRadiusKm} km`}</span>
              </div>

              {facilities.map((facility) => (
                <FacilityCard key={facility.id} facility={facility} />
              ))}
            </div>
          )}

          {/* Empty State */}
          {!isLoadingFacilities && !facilitiesError && facilities.length === 0 && (
            <div className="radar-empty text-center py-12 px-4 rounded-2xl border border-dashed border-slate-300 bg-white/60">
              <UiGlyph name="health" size={30} className="mx-auto text-sky-700" />
              <h3 className="text-base font-bold text-navy-900 mt-2">
                Tidak ada faskes ditemukan dalam radius ini
              </h3>
              <p className="text-xs text-text-muted mt-1 max-w-md mx-auto">
                {`Belum ada fasilitas kesehatan terdaftar pada radius ${selectedRadiusKm} km dari koordinat Anda. Coba perluas radius pencarian.`}
              </p>
              {selectedRadiusKm < 50 && (
                <button
                  type="button"
                  onClick={handleBroadenRadius}
                  className="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition-all cursor-pointer"
                >
                  Perluas Radius Pencarian
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: DIREKTORI OBAT BPOM */}
      {activeTab === 1 && (
        <div className="radar-content">
          {/* Medicine Search Bar */}
          <MedicineSearchBar
            className="radar-medicine-search"
            query={medicineQuery}
            onQueryChange={handleMedicineQueryChange}
            selectedClass={selectedDrugClass}
            onSelectClass={handleDrugClassChange}
            isSearching={isSearchingMedicines}
          />

          {/* Loading Skeleton */}
          {isSearchingMedicines && (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 animate-pulse"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-28 h-5 rounded-full bg-slate-200" />
                    <div className="w-20 h-5 rounded-full bg-slate-200" />
                  </div>
                  <div className="w-1/2 h-6 rounded-md bg-slate-200" />
                  <div className="w-full h-12 rounded-xl bg-slate-100" />
                </div>
              ))}
            </div>
          )}

          {/* Error Banner */}
          {medicinesError && !isSearchingMedicines && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-red-800 text-xs sm:text-sm">
              <p className="font-bold">Gagal mencari obat resmi BPOM:</p>
              <p className="mt-0.5">{medicinesError}</p>
            </div>
          )}

          {/* Search Results List */}
          {!isSearchingMedicines && medicinesResult && medicinesResult.items.length > 0 && (
            <div className="radar-results-list radar-results-list--medicines">
              <div className="radar-results-list__heading flex items-center justify-between text-xs text-text-muted px-1">
                <span className="font-bold uppercase tracking-wider">
                  {medicinesResult.query
                    ? `Ditemukan ${medicinesResult.totalFound} Obat`
                    : `Menampilkan ${medicinesResult.totalFound} Obat Katalog BPOM`}
                </span>
                <span>
                  {medicinesResult.query
                    ? `Kata Kunci: "${medicinesResult.query}"`
                    : 'Katalog Lengkap Terverifikasi'}
                </span>
              </div>

              {medicinesResult.items.map((medicine, idx) => (
                <MedicineCard
                  key={medicine.id ?? `${medicine.genericName}-${idx}`}
                  medicine={medicine}
                  onScheduleReminder={handleScheduleMedicineReminder}
                />
              ))}
            </div>
          )}

          {/* Empty Search Result */}
          {!isSearchingMedicines &&
            medicinesResult &&
            medicinesResult.items.length === 0 &&
            medicineQuery.trim().length > 0 && (
              <div className="radar-empty text-center py-12 px-4 rounded-2xl border border-dashed border-slate-300 bg-white/60">
                <UiGlyph name="medicine" size={30} className="mx-auto text-sky-700" />
                <h3 className="text-base font-bold text-navy-900 mt-2">
                  Obat tidak ditemukan
                </h3>
                <p className="text-xs text-text-muted mt-1 max-w-md mx-auto">
                  {`Tidak ada obat terdaftar BPOM yang cocok dengan kata kunci "${medicineQuery}". Periksa ejaan atau cari nama generik bahan aktifnya.`}
                </p>
              </div>
            )}

          {/* Initial State when no query entered yet */}
          {!isSearchingMedicines && !medicinesResult && medicineQuery.trim().length === 0 && (
            <div>
              {recommendedMedicines.length > 0 ? (
                <div className="radar-results-list radar-results-list--medicines">
                  <div className="flex items-center gap-2 px-1 mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                      Obat &amp; Suplemen Terverifikasi dari Faskes Sekitar
                    </span>
                  </div>
                  {recommendedMedicines.map((med, idx) => (
                    <MedicineCard
                      key={med.id ?? `${med.genericName}-${idx}`}
                      medicine={med}
                      onScheduleReminder={handleScheduleMedicineReminder}
                    />
                  ))}
                </div>
              ) : (
                <div className="radar-empty text-center py-12 px-4 rounded-2xl border border-dashed border-slate-300 bg-white/60">
                  <UiGlyph name="search" size={30} className="mx-auto text-sky-700" />
                  <h3 className="text-base font-bold text-navy-900 mt-2">
                    Pencarian Katalog Obat Resmi BPOM
                  </h3>
                  <p className="text-xs text-text-muted mt-1 max-w-md mx-auto">
                    Ketik nama obat, merk dagang, atau indikasi pada kolom pencarian di atas untuk memeriksa legalitas Nomor Izin Edar (NIE), golongan obat, dan dosis acuan resmi.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
