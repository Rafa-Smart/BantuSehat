'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ImageFocusEditor, type ImageFocusEditorHandle } from './image-focus-editor';
import {
  BiotechIcon, CameraIcon, HealingIcon, UploadFileIcon, CloseIcon, CheckCircleIcon, DocumentIcon,
} from '@/presentation/components/icons';
import { ScannerLabOptions, ScannerSkinOptions, ScannerWoundOptions } from './scanner-file-picker-sections';
import { ScanProfileToggle } from './scan-profile-toggle';
import { ScannerDemoSamples } from './scanner-demo-samples';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export interface ScannerFilePickerProps {
  currentTab: number;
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
  includeProfile?: boolean;
  onChangeIncludeProfile?: (value: boolean) => void;
  onChangeWoundNotes: (notes: string) => void;
  onFileSelected: (file: File) => void;
  onClearFile: () => void;
  onAnalyze: (preparedFile?: File) => void | Promise<void>;
}

const TAB_CONFIG = {
  0: { title: 'Hasil laboratorium', subtitle: 'Pilih PDF, DOCX, XLSX, PNG, atau JPG yang terbaca jelas. Maksimal 10 MB.', accept: '.pdf,.docx,.xlsx,.png,.jpg,.jpeg', icon: BiotechIcon, buttonLabel: 'Pilih dokumen PDF, DOCX, XLSX, atau gambar', analyzeLabel: 'Analisis hasil laboratorium' },
  1: { title: 'Observasi kulit', subtitle: 'Gunakan foto fokus dengan cahaya cukup dan tanpa filter. Maksimal 10 MB.', accept: 'image/png,image/jpeg,image/webp', icon: CameraIcon, buttonLabel: 'Pilih atau ambil foto lesi kulit', analyzeLabel: 'Analisis foto kulit' },
  2: { title: 'Observasi luka', subtitle: 'Gunakan foto luka dengan pencahayaan baik dan fokus tajam. Maksimal 10 MB.', accept: 'image/png,image/jpeg,image/webp', icon: HealingIcon, buttonLabel: 'Pilih atau ambil foto luka', analyzeLabel: 'Analisis foto luka' },
};

export function ScannerFilePicker({ currentTab, selectedFile, previewUrl: externalPreviewUrl, isScanning, labGender, onSelectLabGender, patientAgeYears, onPatientAgeYearsChange, skinEvolvingSigns, skinEvolutionAnswered, onSelectSkinEvolution, skinNotes, onChangeSkinNotes, woundNotes, onChangeWoundNotes, includeProfile, onChangeIncludeProfile, onFileSelected, onClearFile, onAnalyze }: ScannerFilePickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const focusEditorRef = useRef<ImageFocusEditorHandle>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [internalPreviewUrl, setInternalPreviewUrl] = useState<string | null>(null);

  const previewUrl = externalPreviewUrl ?? internalPreviewUrl;
  useEffect(() => { return () => { if (internalPreviewUrl) URL.revokeObjectURL(internalPreviewUrl); }; }, [internalPreviewUrl]);

  const handleValidateAndSelect = (file: File) => {
    setPickerError(null);
    if (file.size <= 0) { setPickerError('File kosong atau tidak dapat dibaca. Pilih file lain.'); return; }
    if (file.size > MAX_UPLOAD_BYTES) { setPickerError('Ukuran file maksimal 10 MB. Pilih file yang lebih kecil atau kompres dokumen terlebih dahulu.'); return; }
    if ((currentTab === 1 || currentTab === 2) && !file.type.startsWith('image/')) { setPickerError('Pemindaian kulit dan luka hanya menerima file gambar PNG, JPG, atau WEBP.'); return; }
    if (file.type.startsWith('image/')) { setInternalPreviewUrl(URL.createObjectURL(file)); } else { setInternalPreviewUrl(null); }
    onFileSelected(file);
  };

  const handleClear = () => { if (internalPreviewUrl) { URL.revokeObjectURL(internalPreviewUrl); setInternalPreviewUrl(null); } onClearFile(); };
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); if (!isScanning) setIsDragging(true); };
  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); setIsDragging(false); };
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault(); setIsDragging(false);
    if (isScanning) return;
    if (currentTab === 0 && (!labGender || patientAgeYears === null)) { setPickerError('Isi umur pasien dan pilih jenis acuan laboratorium sebelum memindai.'); return; }
    const files = e.dataTransfer.files;
    if (files && files.length > 0) handleValidateAndSelect(files[0]!);
  };
  const openFileDialog = () => {
    setPickerError(null);
    if (currentTab === 0 && (!labGender || patientAgeYears === null)) { setPickerError('Isi umur pasien dan pilih jenis acuan laboratorium sebelum memindai.'); return; }
    fileInputRef.current?.click();
  };

  const tabConfig = TAB_CONFIG[currentTab as 0 | 1 | 2] ?? { title: 'Pemeriksaan', subtitle: 'Maksimal 10 MB.', accept: '*/*', icon: UploadFileIcon, buttonLabel: 'Pilih file', analyzeLabel: 'Analisis file' };
  const TabIcon = tabConfig.icon;
  const isAnalyzeDisabled = isScanning || !selectedFile || (currentTab === 0 && (!labGender || patientAgeYears === null));

  return (
    <FrostedGlassCard className="scanner-picker p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-sky-100 border border-sky-200 shrink-0"><TabIcon size={22} className="text-navy-800" /></div>
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-sm sm:text-base font-bold text-navy-900">{tabConfig.title}</h2>
          <p className="text-xs text-text-muted mt-0.5 leading-relaxed">{tabConfig.subtitle}</p>
        </div>
      </div>
      {pickerError && (<div role="alert" className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">{pickerError}</div>)}
      {currentTab === 0 && (<ScannerLabOptions isScanning={isScanning} labGender={labGender} onSelectLabGender={onSelectLabGender} patientAgeYears={patientAgeYears} onPatientAgeYearsChange={onPatientAgeYearsChange} onClearPickerError={() => setPickerError(null)} />)}
      {currentTab === 1 && (<ScannerSkinOptions isScanning={isScanning} skinEvolvingSigns={skinEvolvingSigns} skinEvolutionAnswered={skinEvolutionAnswered} onSelectSkinEvolution={onSelectSkinEvolution} skinNotes={skinNotes} onChangeSkinNotes={onChangeSkinNotes} />)}
      {currentTab === 2 && (<ScannerWoundOptions isScanning={isScanning} woundNotes={woundNotes} onChangeWoundNotes={onChangeWoundNotes} />)}
      {(currentTab === 1 || currentTab === 2) && onChangeIncludeProfile && (<ScanProfileToggle checked={includeProfile ?? false} disabled={isScanning} onChange={onChangeIncludeProfile} />)}
      <input ref={fileInputRef} type="file" accept={tabConfig.accept} className="hidden" onChange={(e) => { const files = e.target.files; if (files && files.length > 0) handleValidateAndSelect(files[0]!); }} />
      <div className="mt-4">
        {!selectedFile ? (
          <div role="button" tabIndex={isScanning ? -1 : 0} aria-label={tabConfig.buttonLabel} onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop} onClick={openFileDialog} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFileDialog(); } }} className={`scanner-picker__dropzone border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${isDragging ? 'border-navy-800 bg-sky-100/60 scale-[1.01]' : 'border-sky-200 hover:border-sky-300 hover:bg-sky-50/40 bg-white/40'} ${isScanning ? 'pointer-events-none opacity-50' : ''}`}>
            <div className="flex flex-col items-center gap-2">
              <div className="p-3 rounded-full bg-sky-100 text-navy-800"><UploadFileIcon size={24} /></div>
              <p className="text-xs sm:text-sm font-semibold text-navy-900">Tarik &amp; letakkan berkas di sini, atau <span className="text-sky-500 underline underline-offset-2">pilih berkas</span></p>
              <p className="text-[11px] text-text-muted">{tabConfig.subtitle}</p>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-800 border border-sky-200">
                <span>🎯</span>
                <span>{currentTab === 0 ? 'Tips: Foto tegak lurus sejajar kertas lab, pastikan nilai rujukan terbaca' : currentTab === 1 ? 'Tips: Posisikan tahi lalat/lesi kulit di tengah target oval dengan cahaya cukup' : 'Tips: Posisikan area tepi & dasar luka dalam bingkai fokus tanpa filter'}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-sky-100/50 border border-sky-200 text-navy-900 space-y-3" role="region" aria-label={`Berkas terpilih: ${selectedFile.name}`}>
            {previewUrl && currentTab === 0 && (
              <div className="relative aspect-video max-h-56 rounded-2xl overflow-hidden bg-slate-900/90 border border-sky-200 flex items-center justify-center group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt={selectedFile.name} className="w-full h-full object-contain" />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-3">
                  <div className="w-4/5 h-4/5 rounded-xl border-2 border-dashed border-sky-400/80 bg-sky-950/10 flex flex-col justify-between p-2 shadow-inner">
                    <span className="text-[10px] font-bold text-sky-100 bg-sky-900/80 px-2 py-0.5 rounded-md self-start">Area Dokumen Lab LOINC</span>
                    <span className="text-[9px] text-sky-100/90 bg-sky-900/80 px-2 py-0.5 rounded-md self-end">Pastikan Nilai Uji &amp; Rujukan Berada di Dalam</span>
                  </div>
                </div>
              </div>
            )}
            {selectedFile.type.startsWith('image/') && (currentTab === 1 || currentTab === 2) && (<ImageFocusEditor ref={focusEditorRef} file={selectedFile} disabled={isScanning} mode={currentTab === 1 ? 'skin' : 'wound'} />)}
            <div className="flex items-center gap-3">
              {currentTab === 0 ? (<div className="w-10 h-10 rounded-xl bg-sky-100 border border-sky-200 flex items-center justify-center shrink-0"><DocumentIcon size={20} className="text-navy-800" /></div>) : (<CheckCircleIcon size={20} className="text-kemenkesGreen shrink-0" />)}
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-semibold text-navy-900 truncate">{selectedFile.name}</p>
                <p className="text-[11px] text-text-muted">{(selectedFile.size / 1024).toFixed(1)} KB · {isScanning ? 'Sedang dianalisis…' : 'Siap dianalisis · belum dikirim'}</p>
              </div>
              <button type="button" disabled={isScanning} onClick={handleClear} aria-label="Hapus pilihan file" className="p-2 rounded-xl text-text-muted hover:text-navy-900 hover:bg-sky-100 transition-colors disabled:opacity-40"><CloseIcon size={18} /></button>
            </div>
            <div className="pt-2 border-t border-sky-200/60">
              <button type="button" disabled={isAnalyzeDisabled} onClick={async () => { setPickerError(null); try { const preparedFile = currentTab === 1 || currentTab === 2 ? await focusEditorRef.current?.exportFocusedFile() : undefined; await onAnalyze(preparedFile); } catch (error) { setPickerError(error instanceof Error ? error.message : 'Area fokus tidak dapat diproses.'); } }} className="w-full min-h-[48px] py-2.5 px-4 rounded-xl bg-navy-800 hover:bg-navy-900 active:scale-[0.99] text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                {isScanning ? (<><BusySkeleton /><span>Sedang menganalisis…</span></>) : (<span>{tabConfig.analyzeLabel}</span>)}
              </button>
              <p className="text-[11px] text-text-muted text-center mt-1.5">File hanya dikirim setelah Anda menekan tombol analisis.</p>
            </div>
          </div>
        )}
      </div>
      {!selectedFile && (
        <ScannerDemoSamples
          tab={currentTab}
          disabled={isScanning}
          onPick={(file) => {
            if (currentTab === 0 && (!labGender || patientAgeYears === null)) { setPickerError('Isi umur pasien dan pilih jenis acuan laboratorium sebelum memilih contoh.'); return; }
            handleValidateAndSelect(file);
          }}
          onError={setPickerError}
        />
      )}
    </FrostedGlassCard>
  );
}
