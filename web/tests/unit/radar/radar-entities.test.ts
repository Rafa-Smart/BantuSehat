import { describe, expect, it } from 'vitest';
import {
  formatDistance,
  getFacilityTypeLabel,
  parseDrugClassification,
  getDrugClassificationLabel,
  formatBrandNames,
  buildGoogleMapsUrl,
  buildOpenStreetMapUrl,
} from '@/domain/entities/radar';

describe('Radar Domain Entities & Helpers', () => {
  describe('Distance Formatting', () => {
    it('formats distance in meters when under 1.0 km', () => {
      expect(formatDistance(0.35)).toBe('350 m');
      expect(formatDistance(0.05)).toBe('50 m');
      expect(formatDistance(0.999)).toBe('999 m');
    });

    it('formats distance in kilometers with 1 decimal when 1.0 km or more', () => {
      expect(formatDistance(1.0)).toBe('1.0 km');
      expect(formatDistance(1.24)).toBe('1.2 km');
      expect(formatDistance(5.67)).toBe('5.7 km');
      expect(formatDistance(24.0)).toBe('24.0 km');
    });
  });

  describe('Facility Type Labels', () => {
    it('maps English and Indonesian synonyms to standard title case', () => {
      expect(getFacilityTypeLabel('hospital')).toBe('Rumah Sakit');
      expect(getFacilityTypeLabel('rumah sakit')).toBe('Rumah Sakit');
      expect(getFacilityTypeLabel('puskesmas')).toBe('Puskesmas');
      expect(getFacilityTypeLabel('clinic')).toBe('Klinik');
      expect(getFacilityTypeLabel('klinik')).toBe('Klinik');
      expect(getFacilityTypeLabel('pharmacy')).toBe('Apotek');
      expect(getFacilityTypeLabel('apotek')).toBe('Apotek');
    });

    it('falls back gracefully for unknown facility types', () => {
      expect(getFacilityTypeLabel('Laboratorium')).toBe('Laboratorium');
      expect(getFacilityTypeLabel('')).toBe('Fasilitas Kesehatan');
    });
  });

  describe('BPOM Drug Classification', () => {
    it('correctly parses various Indonesian drug classification strings', () => {
      expect(parseDrugClassification('Obat Bebas')).toBe('bebas');
      expect(parseDrugClassification('bebas')).toBe('bebas');
      expect(parseDrugClassification('Obat Bebas Terbatas')).toBe('bebasTerbatas');
      expect(parseDrugClassification('bebas terbatas')).toBe('bebasTerbatas');
      expect(parseDrugClassification('Obat Keras')).toBe('keras');
      expect(parseDrugClassification('resep dokter')).toBe('keras');
      expect(parseDrugClassification('unknown')).toBe('keras');
    });

    it('returns official color-coded label strings', () => {
      expect(getDrugClassificationLabel('bebas')).toBe('Obat Bebas (Hijau)');
      expect(getDrugClassificationLabel('bebasTerbatas')).toBe('Obat Bebas Terbatas (Biru)');
      expect(getDrugClassificationLabel('keras')).toBe('Obat Keras / Resep Dokter (Merah - K)');
    });
  });

  describe('Brand Names Formatting', () => {
    it('joins multiple brand names with comma and handles empty arrays', () => {
      expect(formatBrandNames(['Panadol', 'Sanmol', 'Biogesic'])).toBe('Panadol, Sanmol, Biogesic');
      expect(formatBrandNames([])).toBe('-');
    });
  });

  describe('External Maps URLs', () => {
    it('constructs Google Maps search URLs with and without facility name', () => {
      const gmapsWithName = buildGoogleMapsUrl(-6.175392, 106.827153, 'RSUD Tarakan');
      expect(gmapsWithName).toContain('https://www.google.com/maps/search/?api=1&query=RSUD%20Tarakan+-6.175392,106.827153');

      const gmapsCoordsOnly = buildGoogleMapsUrl(-6.175392, 106.827153);
      expect(gmapsCoordsOnly).toBe('https://www.google.com/maps/search/?api=1&query=-6.175392,106.827153');
    });

    it('constructs OpenStreetMap URLs with zoom 16 markers', () => {
      const osm = buildOpenStreetMapUrl(-6.175392, 106.827153);
      expect(osm).toBe('https://www.openstreetmap.org/?mlat=-6.175392&mlon=106.827153#map=16/-6.175392/106.827153');
    });
  });
});
