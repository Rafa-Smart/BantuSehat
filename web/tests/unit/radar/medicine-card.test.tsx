import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MedicineCard } from '@/presentation/radar/medicine-card';
import type { BpomMedicine } from '@/domain/entities/radar';

describe('MedicineCard Component', () => {
  const dummyMedicine: BpomMedicine = {
    id: 1,
    genericName: 'Paracetamol 500 mg',
    brandNames: ['Panadol', 'Sanmol', 'Biogesic'],
    drugClass: 'bebas',
    indication: 'Meringankan rasa sakit pada sakit kepala, sakit gigi, dan menurunkan demam.',
    standardDosage: 'Dewasa: 1-2 tablet 3-4 kali sehari.',
    warnings: 'Hati-hati penggunaan pada penderita penyakit ginjal.',
    canPurchaseOnline: true,
    onlineSearchQuery: 'Paracetamol 500mg',
    isPrescriptionRequired: false,
    bpomRegistrationNumber: 'DBL8804505804A1',
    sourceUrl: 'https://pionas.pom.go.id/obat/paracetamol',
    verifiedAt: '2026-01-10',
    registrationExpiresAt: '2029-01-10',
  };

  it('renders generic name, brand names, indication, dosage, and warnings', () => {
    const html = renderToString(<MedicineCard medicine={dummyMedicine} />);

    expect(html).toContain('Paracetamol 500 mg');
    expect(html).toContain('Panadol, Sanmol, Biogesic');
    expect(html).toContain('Meringankan rasa sakit');
    expect(html).toContain('Dewasa: 1-2 tablet');
    expect(html).toContain('Hati-hati penggunaan');
  });

  it('renders BPOM NIE badge and expiration date', () => {
    const html = renderToString(<MedicineCard medicine={dummyMedicine} />);

    expect(html).toContain('No. Izin Edar: DBL8804505804A1');
    expect(html).toContain('Izin edar berlaku s/d 2029-01-10');
  });

  it('renders drug classification badge and prescription status correctly', () => {
    const bebasHtml = renderToString(<MedicineCard medicine={dummyMedicine} />);
    expect(bebasHtml).toContain('Obat Bebas (Hijau)');
    expect(bebasHtml).toContain('Bebas Tanpa Resep');
    expect(bebasHtml).toContain('Tersedia Online (PSEF)');

    const kerasMedicine: BpomMedicine = {
      ...dummyMedicine,
      drugClass: 'keras',
      isPrescriptionRequired: true,
      canPurchaseOnline: false,
    };
    const kerasHtml = renderToString(<MedicineCard medicine={kerasMedicine} />);
    expect(kerasHtml).toContain('Obat Keras / Resep Dokter (Merah - K)');
    expect(kerasHtml).toContain('Wajib Resep Dokter');
    expect(kerasHtml).not.toContain('Tersedia Online (PSEF)');
  });

  it('uses the registration number to open Cek BPOM even if the stored detail URL is obsolete', () => {
    const html = renderToString(<MedicineCard medicine={dummyMedicine} />);
    expect(html).toContain('href="https://cekbpom.pom.go.id/all-produk?query=DBL8804505804A1"');
    expect(html).toContain('Cek izin edar BPOM ↗');
    expect(html).not.toContain(dummyMedicine.sourceUrl);
  });

  it('links to the prefilled reminder form instead of creating a reminder in one click', () => {
    const html = renderToString(<MedicineCard medicine={dummyMedicine} />);
    expect(html).toContain('Atur Jadwal Minum');
    expect(html).toContain('href="/app/pengingat?title=Paracetamol%20500%20mg');
    expect(html).toContain('from=radar');
  });
});
