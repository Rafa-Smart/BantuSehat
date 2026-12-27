export type ScannerDemoTab = 0 | 1 | 2;

export interface ScannerDemoSample {
  id: string;
  title: string;
  file: string;
  mime: string;
}

const base = '/demo-scans/';

/** Contoh dokumen/foto untuk mode demo, per tab (0 = lab, 1 = kulit, 2 = luka). Sama dengan aset aplikasi mobile. */
export const SCANNER_DEMO_SAMPLES: Record<ScannerDemoTab, ScannerDemoSample[]> = {
  0: [
    { id: 'lab_cbc_anemia', title: 'Darah lengkap (Hb rendah, leukosit tinggi)', file: 'sample_lab_darah_lengkap.png', mime: 'image/png' },
    { id: 'lab_glucose_lipid', title: 'Gula darah & kolesterol (di atas rujukan)', file: 'sample_lab_gula_lemak.png', mime: 'image/png' },
  ],
  1: [
    { id: 'mel', title: 'Melanoma maligna', file: 'sample_melanoma.jpg', mime: 'image/jpeg' },
    { id: 'bcc', title: 'Karsinoma sel basal (BCC)', file: 'sample_bcc.jpg', mime: 'image/jpeg' },
    { id: 'akiec', title: 'Keratosis aktinik (pra-kanker)', file: 'sample_akiec.jpg', mime: 'image/jpeg' },
    { id: 'nv', title: 'Tahi lalat jinak (nevus)', file: 'sample_nevi.jpg', mime: 'image/jpeg' },
    { id: 'bkl', title: 'Keratosis seboroik (jinak)', file: 'sample_benign_keratosis.jpg', mime: 'image/jpeg' },
  ],
  2: [
    { id: 'burn1', title: 'Luka bakar derajat 1', file: 'sample_burn_degree1.jpg', mime: 'image/jpeg' },
    { id: 'burn3', title: 'Luka bakar derajat 3', file: 'sample_burn_degree3.jpg', mime: 'image/jpeg' },
    { id: 'cut', title: 'Luka sayat dangkal', file: 'sample_cut_superficial.jpg', mime: 'image/jpeg' },
    { id: 'infected', title: 'Luka terinfeksi (bernanah)', file: 'sample_infected_wound.jpg', mime: 'image/jpeg' },
  ],
};

export function demoSampleUrl(sample: ScannerDemoSample): string {
  return `${base}${sample.file}`;
}
