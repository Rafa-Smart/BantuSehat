import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ScannerFilePicker } from '@/presentation/scanner/scanner-file-picker';

describe('ScannerFilePicker Component', () => {
  const defaultProps = {
    currentTab: 0,
    selectedFile: null,
    isScanning: false,
    labGender: null,
    onSelectLabGender: vi.fn(),
    patientAgeYears: null,
    onPatientAgeYearsChange: vi.fn(),
    skinEvolvingSigns: null,
    skinEvolutionAnswered: false,
    onSelectSkinEvolution: vi.fn(),
    skinNotes: '',
    onChangeSkinNotes: vi.fn(),
    woundNotes: '',
    onChangeWoundNotes: vi.fn(),
    onFileSelected: vi.fn(),
    onClearFile: vi.fn(),
    onAnalyze: vi.fn(),
  };

  it('renders LabScan tab with gender reference selector and instructions', () => {
    const html = renderToString(<ScannerFilePicker {...defaultProps} currentTab={0} />);

    expect(html).toContain('Hasil laboratorium');
    expect(html).toContain('Jenis rentang rujukan pada hasil lab');
    expect(html).toContain('Acuan laki-laki');
    expect(html).toContain('Tarik &amp; letakkan berkas di sini');
    expect(html).toContain('Pilih PDF, DOCX, XLSX, PNG, atau JPG yang terbaca jelas');
  });

  it('renders active selection state when labGender is selected', () => {
    const html = renderToString(
      <ScannerFilePicker {...defaultProps} currentTab={0} labGender="male" />,
    );

    expect(html).toContain('Acuan laki-laki');
    expect(html).toContain('bg-navy-800 text-white');
  });

  it('renders DermaScan tab with evolving signs and notes textarea', () => {
    const html = renderToString(<ScannerFilePicker {...defaultProps} currentTab={1} />);

    expect(html).toContain('Observasi kulit');
    expect(html).toContain('Apakah lesi berubah dari waktu ke waktu?');
    expect(html).toContain('Ya, berubah');
    expect(html).toContain('Tidak berubah');
    expect(html).toContain('Belum tahu');
    expect(html).toContain('Catatan tambahan (opsional)');
  });

  it('renders WoundScan tab with wound notes and tetanus notice', () => {
    const html = renderToString(<ScannerFilePicker {...defaultProps} currentTab={2} />);

    expect(html).toContain('Observasi luka');
    expect(html).toContain('Keterangan luka (opsional)');
    expect(html).toContain('Keputusan pencegahan tetanus tetap memerlukan penilaian tenaga kesehatan');
  });

  it('renders selected file preview and analyze CTA button', () => {
    const file = new File(['mock content'], 'hasil_darah.pdf', {
      type: 'application/pdf',
    });

    const html = renderToString(
      <ScannerFilePicker
        {...defaultProps}
        currentTab={0}
        labGender="male"
        patientAgeYears={34}
        selectedFile={file}
      />,
    );

    expect(html).toContain('hasil_darah.pdf');
    expect(html).toContain('Siap dianalisis · belum dikirim');
    expect(html).toContain('Analisis hasil laboratorium');
  });

  it('renders scanning spinner state when isScanning is true', () => {
    const file = new File(['mock image'], 'lesi.jpg', {
      type: 'image/jpeg',
    });

    const html = renderToString(
      <ScannerFilePicker
        {...defaultProps}
        currentTab={1}
        selectedFile={file}
        isScanning={true}
      />,
    );

    expect(html).toContain('Sedang menganalisis…');
    expect(html).toContain('animate-pulse');
  });

  it('renders a draggable focus editor for skin and wound photos', () => {
    const file = new File(['mock image'], 'area-kulit.jpg', { type: 'image/jpeg' });
    const html = renderToString(
      <ScannerFilePicker {...defaultProps} currentTab={1} selectedFile={file} />,
    );

    expect(html).toContain('Area yang akan dikirim ke AI');
    expect(html).toContain('Perbesar area');
    expect(html).toContain('Geser foto dan atur pembesaran');
    expect(html).toContain('Hanya potongan yang terlihat ini yang dianalisis');
  });
});
