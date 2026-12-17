'use client';

import { useEffect, useRef, useState } from 'react';
import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { RadarFacility } from '@/domain/entities/radar';
import { LoadingSkeleton } from '../components/loading-skeleton';

export interface FacilityMapViewProps {
  latitude: number;
  longitude: number;
  radiusKm: number;
  facilities: RadarFacility[];
}

interface RadarMap {
  leaflet: typeof import('leaflet');
  map: LeafletMap;
  searchLayer: LayerGroup;
  facilityLayer: LayerGroup;
}

function markerColor(type: string) {
  if (type === 'hospital') return '#be123c';
  if (type === 'pharmacy') return '#0f766e';
  return '#1d4ed8';
}

function facilityPopup(facility: RadarFacility) {
  const popup = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = facility.name;
  const distance = document.createElement('p');
  distance.textContent = `${facility.distanceKm.toFixed(1)} km · ${facility.type}`;
  const route = document.createElement('a');
  route.href = `https://www.google.com/maps/dir/?api=1&destination=${facility.latitude},${facility.longitude}`;
  route.target = '_blank';
  route.rel = 'noreferrer noopener';
  route.textContent = 'Buka rute';
  popup.append(name, distance, route);
  return popup;
}

export function FacilityMapView({ latitude, longitude, radiusKm, facilities }: FacilityMapViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const [radar, setRadar] = useState<RadarMap | null>(null);
  const [mapFailed, setMapFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | undefined;
    void import('leaflet').then((leaflet) => {
      if (cancelled || !host.current) return;
      map = leaflet.map(host.current, {
        scrollWheelZoom: false,
        zoomAnimation: false,
        fadeAnimation: false,
        markerZoomAnimation: false,
      });
      leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);
      setRadar({
        leaflet,
        map,
        searchLayer: leaflet.layerGroup().addTo(map),
        facilityLayer: leaflet.layerGroup().addTo(map),
      });
    }).catch(() => {
      map?.remove();
      map = undefined;
      if (!cancelled) setMapFailed(true);
    });
    return () => { cancelled = true; map?.remove(); };
  }, []);

  useEffect(() => {
    if (!radar) return;
    const { leaflet, searchLayer, map } = radar;
    const center = leaflet.latLng(latitude, longitude);
    map.fitBounds(center.toBounds(radiusKm * 2000), { padding: [18, 18], maxZoom: 14, animate: false });
    searchLayer.clearLayers();
    leaflet.circle(center, {
      radius: radiusKm * 1000,
      color: '#0284c7',
      weight: 2,
      fillOpacity: 0.06,
      interactive: false,
    }).addTo(searchLayer);
    leaflet.circleMarker(center, {
      radius: 9, color: '#fff', weight: 3, fillColor: '#0284c7', fillOpacity: 1,
    }).bindPopup('<strong>Pusat pencarian</strong>').addTo(searchLayer);
  }, [latitude, longitude, radiusKm, radar]);

  useEffect(() => {
    if (!radar) return;
    const { leaflet, facilityLayer } = radar;
    facilityLayer.clearLayers();
    for (const facility of facilities.slice(0, 100)) {
      if (!Number.isFinite(facility.latitude) || !Number.isFinite(facility.longitude)) continue;
      leaflet.circleMarker([facility.latitude, facility.longitude], {
        radius: 7, color: '#fff', weight: 2, fillOpacity: 1, fillColor: markerColor(facility.type),
      }).bindPopup(facilityPopup(facility)).addTo(facilityLayer);
    }
  }, [facilities, radar]);

  return (
    <div className="relative z-0 h-[320px] w-full overflow-hidden rounded-2xl border border-sky-200">
      <div ref={host} aria-label="Peta OpenStreetMap fasilitas kesehatan terdekat" className="h-full w-full" />
      {!radar && (mapFailed ? (
        <p role="status" className="absolute inset-0 grid place-items-center bg-sky-50 p-4 text-center text-sm text-navy-800">
          Peta belum tersedia. Daftar fasilitas tetap dapat dibuka di bawah.
        </p>
      ) : (
        <LoadingSkeleton variant="media" label="Memuat peta fasilitas kesehatan" className="absolute inset-0 h-full rounded-none" />
      ))}
    </div>
  );
}
