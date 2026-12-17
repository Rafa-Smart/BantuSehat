import { describe, expect, it } from 'vitest';
import ConsentPage from '@/app/consent/page';
import { FALLBACK_PATIENT_CONSENT } from '@/data/patient-consent/patient-consent-repository-impl';
import { ConsentScreen } from '@/presentation/consent/consent-screen';
import { render } from '../helpers/render';

describe('ConsentScreen Component & /consent Page', () => {
  it('renders all 5 privacy notice sections and 3 mandatory checkboxes', () => {
    const res = render(
      <ConsentScreen
        initialConsent={FALLBACK_PATIENT_CONSENT}
        onAccept={async () => {}}
        onSignOut={async () => {}}
        onDeleteAccount={async () => {}}
      />,
    );

    // Header & Badge
    expect(res.hasText('PERLINDUNGAN DATA PRIBADI')).toBe(true);
    expect(res.hasText('Pemberitahuan & Persetujuan Privasi')).toBe(true);
    expect(res.hasText('Versi: 2026-11-11-v2')).toBe(true);

    // 5 Sections
    expect(res.hasText('Data yang diproses')).toBe(true);
    expect(res.hasText('Penyimpanan dan penghapusan')).toBe(true);
    expect(res.hasText('Pemrosesan oleh penyedia AI')).toBe(true);
    expect(res.hasText('Pencarian fasilitas dan lokasi')).toBe(true);
    expect(res.hasText('Batasan kesehatan')).toBe(true);

    // 3 Mandatory Checkboxes
    expect(
      res.hasText('Saya telah membaca dan memahami seluruh pemberitahuan privasi di atas.'),
    ).toBe(true);
    expect(
      res.hasText(
        'Saya menyetujui pemrosesan data kesehatan (keluhan, hasil lab, foto medis) semata-mata untuk layanan klinis BantuSehat.',
      ),
    ).toBe(true);
    expect(
      res.hasText(
        'Saya memahami bahwa AI berfungsi sebagai Clinical Decision Support System (CDSS) dan bukan pengganti diagnosis dokter.',
      ),
    ).toBe(true);

    // Actions
    expect(res.hasText('Setujui & Lanjutkan')).toBe(true);
    expect(res.hasText('Keluar Akun')).toBe(true);
    expect(res.hasText('Hapus Akun & Data Permanen')).toBe(true);
    expect(res.hasText('Darurat Medis? Panggil 119')).toBe(true);
  });

  it('renders /consent with one title and the consent form', () => {
    const res = render(<ConsentPage />);

    expect(res.hasText('PERLINDUNGAN DATA PRIBADI')).toBe(true);
    expect(res.hasText('Pemberitahuan & Persetujuan Privasi')).toBe(true);
    expect(res.hasText('Setujui & Lanjutkan')).toBe(true);
  });

  it('renders active consent badge and continue button when already consented', () => {
    const consentedState = {
      ...FALLBACK_PATIENT_CONSENT,
      accepted: true,
      acceptedAt: '2026-11-23T10:00:00Z',
    };

    const res = render(
      <ConsentScreen
        initialConsent={consentedState}
        onAccept={async () => {}}
        onSignOut={async () => {}}
        onDeleteAccount={async () => {}}
      />,
    );

    expect(res.hasText('Persetujuan Aktif')).toBe(true);
    expect(res.hasText('Lanjutkan ke Aplikasi')).toBe(true);
  });

  it('renders submit button and actions correctly with onAccept handler', () => {
    const res = render(
      <ConsentScreen
        initialConsent={FALLBACK_PATIENT_CONSENT}
        onAccept={async () => {}}
      />,
    );

    expect(res.hasText('Setujui & Lanjutkan')).toBe(true);
    expect(res.hasText('Keluar Akun')).toBe(true);
  });
});



