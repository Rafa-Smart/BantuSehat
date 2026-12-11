'use client';

import { useEffect, useRef, useState, type DragEvent } from 'react';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ImageFocusEditor, type ImageFocusEditorHandle } from './image-focus-editor';
import {
  BiotechIcon,
  CameraIcon,
  HealingIcon,
  UploadFileIcon,
  CloseIcon,
  CheckCircleIcon,
  DocumentIcon,
  SpinnerIcon,
} from '@/presentation/components/icons';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export interface ScannerFilePickerProps {
  currentTab: number; // 0: Lab, 1: Kulit, 2: Luka
  selectedFile: File | null;
  previewUrl?: string | null;
  isScanning: boolean;
  labGender: 'male' | 'female' | null;
  onSelectLabGender: (gender: 'male' | 'female') => void;
  patientAgeYears: number | null;
  onPatientAgeYearsChange: (age: number | null) => void;
  skinEvolvingSigns: boolean | null;
  skinEvolutionAnswered: boolean;
  onSelectSkinEvolution: (val: boolean | null) => void;
  skinNotes: string;
  onChangeSkinNotes: (notes: string) => void;
  woundNotes: string;
  onChangeWoundNotes: (notes: string) => void;
  onFileSelected: (file: File) => void;
  onClearFile: () => void;
  onAnalyze: (preparedFile?: File) => void | Promise<void>;
}

export function ScannerFilePicker({
  currentTab,
  selectedFile,
  previewUrl: externalPreviewUrl,
  isScanning,
  labGender,
  onSelectLabGender,
  patientAgeYears,
  onPatientAgeYearsChange,
  skinEvolvingSigns,
  skinEvolutionAnswered,
  onSelectSkinEvolution,
  skinNotes,
  onChangeSkinNotes,
  woundNotes,
  onChangeWoundNotes,
  onFileSelected,
  onClearFile,
  onAnalyze,
}: ScannerFilePickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const focusEditorRef = useRef<ImageFocusEditorHandle>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [internalPreviewUrl, setInternalPreviewUrl] = useState<string | null>(null);

  const previewUrl = externalPreviewUrl ?? internalPreviewUrl;

  useEffect(() => {
    return () => {
      if (internalPreviewUrl) URL.revokeObjectURL(internalPreviewUrl);
    };
  }, [internalPreviewUrl]);

  const handleValidateAndSelect = (file: File) => {
    setPickerError(null);
    if (file.size <= 0) {
      setPickerError('File kosong atau tidak dapat dibaca. Pilih file lain.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setPickerError(
        'Ukuran file maksimal 10 MB. Pilih file yang lebih kecil atau kompres dokumen terlebih dahulu.',
      );
      return;
    }
    if ((currentTab === 1 || currentTab === 2) && !file.type.startsWith('image/')) {
      setPickerError('Pemindaian kulit dan luka hanya menerima file gambar PNG, JPG, atau WEBP.');
      return;
    }
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setInternalPreviewUrl(url);
    } else {
      setInternalPreviewUrl(null);
    }
    onFileSelected(file);
  };

  const handleClear = () => {
    if (internalPreviewUrl) {
      URL.revokeObjectURL(internalPreviewUrl);
      setInternalPreviewUrl(null);
    }
    onClearFile();
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isScanning) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isScanning) return;
    if (currentTab === 0 && (!labGender || patientAgeYears === null)) {
      setPickerError('Isi umur pasien dan pilih jenis acuan laboratorium sebelum memindai.');
      return;
    }
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleValidateAndSelect(files[0]!);
    }
  };

  const openFileDialog = () => {
    setPickerError(null);
    if (currentTab === 0 && (!labGender || patientAgeYears === null)) {
      setPickerError('Isi umur pasien dan pilih jenis acuan laboratorium sebelum memindai.');
      return;
    }
    fileInputRef.current?.click();
  };

  const tabConfig = {
    0: {
      title: 'Hasil laboratorium',
      subtitle: 'Pilih PDF, DOCX, XLSX, PNG, atau JPG yang terbaca jelas. Maksimal 10 MB.',
      accept: '.pdf,.docx,.xlsx,.png,.jpg,.jpeg',
      icon: <BiotechIcon size={22} className="text-navy-800" />,
      buttonLabel: 'Pilih dokumen PDF, DOCX, XLSX, atau gambar',
      analyzeLabel: 'Analisis hasil laboratorium',
    },
    1: {
      title: 'Observasi kulit',
      subtitle: 'Gunakan foto fokus dengan cahaya cukup dan tanpa filter. Maksimal 10 MB.',
      accept: 'image/png,image/jpeg,image/webp',
      icon: <CameraIcon size={22} className="text-navy-800" />,
      buttonLabel: 'Pilih atau ambil foto lesi kulit',
      analyzeLabel: 'Analisis foto kulit',
    },
    2: {
      title: 'Observasi luka',
      subtitle: 'Gunakan foto luka dengan pencahayaan baik dan fokus tajam. Maksimal 10 MB.',
      accept: 'image/png,image/jpeg,image/webp',
      icon: <HealingIcon size={22} className="text-navy-800" />,
      buttonLabel: 'Pilih atau ambil foto luka',
      analyzeLabel: 'Analisis foto luka',
    },
  }[currentTab as 0 | 1 | 2] ?? {
    title: 'Pemeriksaan',
    subtitle: 'Maksimal 10 MB.',
    accept: '*/*',
    icon: <UploadFileIcon size={22} className="text-navy-800" />,
    buttonLabel: 'Pilih file',
    analyzeLabel: 'Analisis file',
  };

  const isAnalyzeDisabled =
    isScanning ||
    !selectedFile ||
    (currentTab === 0 && (!labGender || patientAgeYears === null));

  return (
    <FrostedGlassCard className="scanner-picker p-4 sm:p-6">
      {/* Header Info */}
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-sky-100 border border-sky-200 shrink-0">
          {tabConfig.icon}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-sm sm:text-base font-bold text-navy-900">
            {tabConfig.title}
          </h2>
          <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
            {tabConfig.subtitle}
          </p>
        </div>
      </div>

      {/* Error alert if any */}
      {pickerError && (
        <div
          role="alert"
          className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium"
        >
          {pickerError}
        </div>
      )}

      {/* Tab 0: Lab Gender Reference Selector */}
      {currentTab === 0 && (
        <div className="scanner-picker__fields mt-4 pt-4 border-t border-sky-100">
          <label htmlFor="lab-patient-age" className="block text-xs font-semibold text-navy-800 mb-2">
            Umur pasien (tahun)
          </label>
          <input
            id="lab-patient-age"
            type="number"
            inputMode="numeric"
            min={0}
            max={120}
            step={1}
            value={patientAgeYears ?? ''}
            disabled={isScanning}
            onChange={(event) => {
              const value = event.target.value;
              const age = value === '' ? null : Number(value);
              onPatientAgeYearsChange(age !== null && Number.isInteger(age) && age >= 0 && age <= 120 ? age : null);
            }}
            className="min-h-11 w-full max-w-48 rounded-xl border border-sky-200 bg-white px-3 text-sm text-navy-900"
            aria-describedby="lab-patient-age-help"
          />
          <p id="lab-patient-age-help" className="text-[11px] text-text-muted mt-1 leading-relaxed">
            Umur diperlukan karena ambang nilai kritis berbeda untuk pasien dewasa dan anak.
          </p>
          <label className="block text-xs font-semibold text-navy-800 mb-2">
            Jenis rentang rujukan pada hasil lab
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isScanning}
              onClick={() => {
                setPickerError(null);
                onSelectLabGender('male');
              }}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                labGender === 'male'
                  ? 'bg-navy-800 text-white border-navy-800 shadow-xs'
                  : 'bg-white text-text-body border-sky-200 hover:border-sky-300'
              } disabled:opacity-50`}
            >
              Acuan laki-laki
            </button>
            <button
              type="button"
              disabled={isScanning}
              onClick={() => {
                setPickerError(null);
                onSelectLabGender('female');
              }}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                labGender === 'female'
                  ? 'bg-navy-800 text-white border-navy-800 shadow-xs'
                  : 'bg-white text-text-body border-sky-200 hover:border-sky-300'
              } disabled:opacity-50`}
            >
              Acuan perempuan
            </button>
          </div>
          <p className="text-[11px] text-text-muted mt-2 leading-relaxed">
            Pilih jenis rentang yang tercantum pada hasil lab, bukan berdasarkan tebakan.
            Rentang yang tercetak tetap menjadi rujukan utama; tanyakan ke laboratorium jika tidak yakin.
          </p>
        </div>
      )}

      {/* Tab 1: Derma Evolving signs & Notes */}
      {currentTab === 1 && (
        <div className="mt-4 pt-3 border-t border-sky-100 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-navy-800 mb-2">
              Apakah lesi berubah dari waktu ke waktu?
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isScanning}
                onClick={() => onSelectSkinEvolution(true)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  skinEvolvingSigns === true
                    ? 'bg-navy-800 text-white border-navy-800 shadow-xs'
                    : 'bg-white text-text-body border-sky-200 hover:border-sky-300'
                } disabled:opacity-50`}
              >
                Ya, berubah
              </button>
              <button
                type="button"
                disabled={isScanning}
                onClick={() => onSelectSkinEvolution(false)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  skinEvolvingSigns === false
                    ? 'bg-navy-800 text-white border-navy-800 shadow-xs'
                    : 'bg-white text-text-body border-sky-200 hover:border-sky-300'
                } disabled:opacity-50`}
              >
                Tidak berubah
              </button>
              <button
                type="button"
                disabled={isScanning}
                onClick={() => onSelectSkinEvolution(null)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  skinEvolutionAnswered && skinEvolvingSigns === null
                    ? 'bg-navy-800 text-white border-navy-800 shadow-xs'
                    : 'bg-white text-text-body border-sky-200 hover:border-sky-300'
                } disabled:opacity-50`}
              >
                Belum tahu
              </button>
            </div>
          </div>
          <div>
            <label
              htmlFor="skin-notes-input"
              className="block text-xs font-semibold text-navy-800 mb-1"
            >
              Catatan tambahan (opsional)
            </label>
            <textarea
              id="skin-notes-input"
              value={skinNotes}
              disabled={isScanning}
              maxLength={2000}
              rows={2}
              onChange={(e) => onChangeSkinNotes(e.target.value)}
              placeholder="Contoh: kapan mulai berubah, gatal, nyeri, atau berdarah"
              className="w-full text-xs p-2.5 rounded-xl border border-sky-200 focus:outline-none focus:ring-2 focus:ring-navy-800 focus:border-navy-800 bg-white/80 resize-none disabled:opacity-60"
            />
            <p className="text-[11px] text-text-muted mt-1">
              Catatan dan riwayat perubahan akan digabungkan dengan temuan foto saat analisis,
              lalu dihapus saat foto diganti.
            </p>
          </div>
        </div>
      )}

      {/* Tab 2: Wound Notes & Tetanus Notice */}
      {currentTab === 2 && (
        <div className="mt-4 pt-3 border-t border-sky-100 space-y-2">
          <label
            htmlFor="wound-notes-input"
            className="block text-xs font-semibold text-navy-800 mb-1"
          >
            Keterangan luka (opsional)
          </label>
          <textarea
            id="wound-notes-input"
            value={woundNotes}
            disabled={isScanning}
            maxLength={2000}
            rows={2}
            onChange={(e) => onChangeWoundNotes(e.target.value)}
            placeholder="Contoh: kapan terjadi, penyebab, nyeri, demam, cairan/nanah, terkena tanah/kotoran"
            className="w-full text-xs p-2.5 rounded-xl border border-sky-200 focus:outline-none focus:ring-2 focus:ring-navy-800 focus:border-navy-800 bg-white/80 resize-none disabled:opacity-60"
          />
          <p className="text-[11px] text-text-muted">
            Keterangan ini digabungkan dengan temuan foto saat analisis dan dihapus saat foto diganti.
          </p>
          <p className="text-[11px] text-amber-700 font-medium">
            Keputusan pencegahan tetanus tetap memerlukan penilaian tenaga kesehatan dan riwayat imunisasi.
          </p>
        </div>
      )}

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={tabConfig.accept}
        className="hidden"
        onChange={(e) => {
          const files = e.target.files;
          if (files && files.length > 0) {
            handleValidateAndSelect(files[0]!);
          }
        }}
      />

      {/* Dropzone & Picker Button */}
      <div className="mt-4">
        {!selectedFile ? (
          <div
            role="button"
            tabIndex={isScanning ? -1 : 0}
            aria-label={tabConfig.buttonLabel}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={openFileDialog}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openFileDialog();
              }
            }}
            className={`scanner-picker__dropzone border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-navy-800 bg-sky-100/60 scale-[1.01]'
                : 'border-sky-200 hover:border-sky-300 hover:bg-sky-50/40 bg-white/40'
            } ${isScanning ? 'pointer-events-none opacity-50' : ''}`}
          >
            <div className="flex flex-col items-center gap-2">
              <div className="p-3 rounded-full bg-sky-100 text-navy-800">
                <UploadFileIcon size={24} />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-navy-900">
                Tarik &amp; letakkan berkas di sini, atau{' '}
                <span className="text-sky-500 underline underline-offset-2">pilih berkas</span>
              </p>
              <p className="text-[11px] text-text-muted">
                {tabConfig.subtitle}
              </p>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-800 border border-sky-200">
                <span>🎯</span>
                <span>
                  {currentTab === 0
                    ? 'Tips: Foto tegak lurus sejajar kertas lab, pastikan nilai rujukan terbaca'
                    : currentTab === 1
                    ? 'Tips: Posisikan tahi lalat/lesi kulit di tengah target oval dengan cahaya cukup'
                    : 'Tips: Posisikan area tepi & dasar luka dalam bingkai fokus tanpa filter'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Selected File Preview Card */
          <div
            className="p-3.5 rounded-2xl bg-sky-100/50 border border-sky-200 text-navy-900 space-y-3"
            role="region"
            aria-label={`Berkas terpilih: ${selectedFile.name}`}
          >
            {/* Lab documents keep a simple preview; clinical images get a real crop/focus editor. */}
            {previewUrl && currentTab === 0 && (
              <div className="relative aspect-video max-h-56 rounded-2xl overflow-hidden bg-slate-900/90 border border-sky-200 flex items-center justify-center group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={selectedFile.name}
                  className="w-full h-full object-contain"
                />

                {/* Viewfinder Framing Overlay */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-3">
                  {currentTab === 0 ? (
                    <div className="w-4/5 h-4/5 rounded-xl border-2 border-dashed border-sky-400/80 bg-sky-950/10 flex flex-col justify-between p-2 shadow-inner">
                      <span className="text-[10px] font-bold text-sky-100 bg-sky-900/80 px-2 py-0.5 rounded-md self-start">
                        Area Dokumen Lab LOINC
                      </span>
                      <span className="text-[9px] text-sky-100/90 bg-sky-900/80 px-2 py-0.5 rounded-md self-end">
                        Pastikan Nilai Uji &amp; Rujukan Berada di Dalam
                      </span>
                    </div>
                  ) : currentTab === 1 ? (
                    <div className="w-36 h-36 rounded-full border-2 border-dashed border-teal-400/90 bg-teal-950/10 flex items-center justify-center shadow-inner">
                      <div className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-ping opacity-75" />
                    </div>
                  ) : (
                    <div className="w-44 h-32 rounded-xl border-2 border-dashed border-rose-400/90 bg-rose-950/10 flex items-center justify-center relative">
                      <div className="absolute w-5 h-0.5 bg-rose-400" />
                      <div className="absolute h-5 w-0.5 bg-rose-400" />
                    </div>
                  )}
                </div>
              </div>
            )}

            {selectedFile.type.startsWith('image/') && (currentTab === 1 || currentTab === 2) && (
              <ImageFocusEditor
                ref={focusEditorRef}
                file={selectedFile}
                disabled={isScanning}
                mode={currentTab === 1 ? 'skin' : 'wound'}
              />
            )}

            <div className="flex items-center gap-3">
              {currentTab === 0 ? (
                <div className="w-10 h-10 rounded-xl bg-sky-100 border border-sky-200 flex items-center justify-center shrink-0">
                  <DocumentIcon size={20} className="text-navy-800" />
                </div>
              ) : (
                <CheckCircleIcon size={20} className="text-kemenkesGreen shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-semibold text-navy-900 truncate">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-text-muted">
                  {(selectedFile.size / 1024).toFixed(1)} KB ·{' '}
                  {isScanning ? 'Sedang dianalisis…' : 'Siap dianalisis · belum dikirim'}
                </p>
              </div>
              <button
                type="button"
                disabled={isScanning}
                onClick={handleClear}
                aria-label="Hapus pilihan file"
                className="p-2 rounded-xl text-text-muted hover:text-navy-900 hover:bg-sky-100 transition-colors disabled:opacity-40"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {/* Analyze CTA button */}
            <div className="pt-2 border-t border-sky-200/60">
              <button
                type="button"
                disabled={isAnalyzeDisabled}
                onClick={async () => {
                  setPickerError(null);
                  try {
                    const preparedFile = currentTab === 1 || currentTab === 2
                      ? await focusEditorRef.current?.exportFocusedFile()
                      : undefined;
                    await onAnalyze(preparedFile);
                  } catch (error) {
                    setPickerError(error instanceof Error ? error.message : 'Area fokus tidak dapat diproses.');
                  }
                }}
                className="w-full min-h-[48px] py-2.5 px-4 rounded-xl bg-navy-800 hover:bg-navy-900 active:scale-[0.99] text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isScanning ? (
                  <>
                    <SpinnerIcon size={18} className="text-white" />
                    <span>Sedang menganalisis…</span>
                  </>
                ) : (
                  <span>{tabConfig.analyzeLabel}</span>
                )}
              </button>
              <p className="text-[11px] text-text-muted text-center mt-1.5">
                File hanya dikirim setelah Anda menekan tombol analisis.
              </p>
            </div>
          </div>
        )}
      </div>
    </FrostedGlassCard>
  );
}
