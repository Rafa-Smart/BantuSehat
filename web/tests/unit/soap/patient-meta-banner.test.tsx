import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { PatientMetaBanner } from '@/presentation/soap/patient-meta-banner';

describe('PatientMetaBanner Component', () => {
  const samplePatient = {
    fullName: 'drg. Anindita Putri',
    maskedNik: '3174**********88',
    gender: 'Perempuan',
    ageYears: 29,
  };

  it('renders patient identity, masked NIK badge, and record details', () => {
    const html = renderToString(
      <PatientMetaBanner
        patient={samplePatient}
        recordNumber="RME-202611-0099"
        createdAt="2026-11-23T14:15:00Z"
      />,
    );

    expect(html).toContain('Identitas Pasien');
    expect(html).toContain('drg. Anindita Putri');
    expect(html).toContain('NIK ditampilkan tersamarkan');
    expect(html).toContain('3174**********88');
    expect(html).toContain('29 tahun');
    expect(html).toContain('Perempuan');
    expect(html).toContain('RME-202611-0099');
    expect(html).toContain('Pratinjau Otomatis');
  });

  it('handles null age gracefully with fallback text', () => {
    const html = renderToString(
      <PatientMetaBanner
        patient={{ ...samplePatient, ageYears: null }}
        recordNumber="RME-202611-0100"
        createdAt="2026-11-23T14:15:00Z"
      />,
    );

    expect(html).toContain('Belum tercatat');
  });
});
