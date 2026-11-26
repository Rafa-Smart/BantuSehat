'use client';

import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import type { RadarFacility } from '@/domain/entities/radar';

export interface FacilityMapViewProps {
  latitude: number;
  longitude: number;
  facilities: RadarFacility[];
}

export function FacilityMapView({ latitude, longitude, facilities }: FacilityMapViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<import('leaflet').Map | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import('leaflet').then((L) => {
      if (cancelled || !host.current) return;
      if (map.current) map.current.remove();
      const instance = L.map(host.current, { scrollWheelZoom: false }).setView([latitude, longitude], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(instance);
      L.circleMarker([latitude, longitude], { radius: 9, color: '#fff', weight: 3, fillColor: '#0284c7', fillOpacity: 1 })
        .bindPopup('<strong>Lokasi Anda</strong>').addTo(instance);
      for (const facility of facilities) {
        if (!Number.isFinite(facility.latitude) || !Number.isFinite(facility.longitude)) continue;
        const marker = L.marker([facility.latitude, facility.longitude]).addTo(instance);
        const popup = document.createElement('div');
        const name = document.createElement('strong'); name.textContent = facility.name;
        const distance = document.createElement('p'); distance.textContent = `${facility.distanceKm.toFixed(1)} km · ${facility.type}`;
        const route = document.createElement('a');
        route.href = `https://www.google.com/maps/dir/?api=1&destination=${facility.latitude},${facility.longitude}`;
        route.target = '_blank'; route.rel = 'noreferrer noopener'; route.textContent = 'Buka rute';
        popup.append(name, distance, route); marker.bindPopup(popup);
      }
      map.current = instance;
      window.setTimeout(() => instance.invalidateSize(), 0);
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
  }, [latitude, longitude, facilities]);

  return <div ref={host} aria-label="Peta OpenStreetMap fasilitas kesehatan terdekat" className="z-0 h-[320px] w-full overflow-hidden rounded-2xl border border-sky-200" />;
}
