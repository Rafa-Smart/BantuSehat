'use client';

import { FrostedGlassCard } from '../components/frosted-glass-card';
import { UiGlyph } from '../components/ui-glyph';
import { useWebQrScannerCard } from './use-web-qr-scanner-card';

export interface WebQrScannerCardProps {
  disabled?: boolean;
  onDetected: (sessionId: string, pin: string) => void;
}

export function WebQrScannerCard({ disabled = false, onDetected }: WebQrScannerCardProps) {
  const { videoRef, fileInputRef, cameraActive, facingMode, statusMessage, errorMessage, startCamera, stopCamera, handleToggleFacing, handleImageUpload } = useWebQrScannerCard(onDetected);

  return (
    <FrostedGlassCard radius={28} padding="p-5 sm:p-6" className="bg-white/80 ring-1 ring-white/90">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-700">
            Scan QR Portal Dokter (Web)
          </p>
          <h2 className="mt-1 text-base font-bold tracking-[-0.03em] text-navy-900">
            Pindai QR Pasien via Kamera atau Unggah Gambar
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!cameraActive ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => void startCamera(facingMode)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-sky-600 px-4 text-xs font-bold text-white transition hover:bg-sky-700 disabled:opacity-50"
            >
              <UiGlyph name="camera" size={14} />
              <span>Buka Kamera</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleToggleFacing}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-sky-100 px-3.5 text-xs font-bold text-navy-800 transition hover:bg-sky-200"
              >
                <span>{facingMode === 'environment' ? 'Kamera Depan' : 'Kamera Belakang'}</span>
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-rose-100 px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-200"
              >
                <span>Tutup</span>
              </button>
            </>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-navy-900 ring-1 ring-sky-200 transition hover:bg-sky-50 disabled:opacity-50"
          >
            <UiGlyph name="document" size={14} />
            <span>Upload Gambar QR</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => { const file = e.target.files?.[0] ?? null; e.target.value = ''; void handleImageUpload(file); }}
          />
        </div>
      </div>

      {cameraActive && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-sky-200 bg-navy-950">
          <video ref={videoRef} playsInline muted className="aspect-video w-full object-cover" />
        </div>
      )}

      {statusMessage && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{statusMessage}</p>
      )}
      {errorMessage && (
        <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{errorMessage}</p>
      )}
    </FrostedGlassCard>
  );
}
