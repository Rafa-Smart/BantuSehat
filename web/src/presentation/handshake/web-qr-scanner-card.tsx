'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import { UiGlyph } from '../components/ui-glyph';

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

export interface WebQrScannerCardProps {
  disabled?: boolean;
  onDetected: (sessionId: string, pin: string) => void;
}

function parseHandshakeQrPayload(raw: string): { sessionId: string; pin: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    const sid = url.searchParams.get('session_id') ?? url.searchParams.get('handshake_id') ?? url.searchParams.get('id') ?? '';
    const pin = url.searchParams.get('pin') ?? '';
    if (sid.trim() && pin.trim()) {
      return { sessionId: sid.trim(), pin: pin.trim() };
    }
  } catch {
    // Bukan URL penuh; lanjut cek JSON atau delimiter.
  }

  if (trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed) as Record<string, unknown>;
      const sid = String(json.session_id ?? json.handshake_id ?? json.id ?? '').trim();
      const pin = String(json.pin ?? '').trim();
      if (sid && pin) return { sessionId: sid, pin };
    } catch {
      // Abaikan JSON tidak valid.
    }
  }

  const [firstPart, secondPart] = trimmed.split(/[:|]/).map((item) => item.trim()).filter(Boolean);
  if (firstPart && secondPart && /^\d{4,8}$/.test(secondPart)) {
    return { sessionId: firstPart, pin: secondPart };
  }

  return null;
}

export function WebQrScannerCard({ disabled = false, onDetected }: WebQrScannerCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const getDetectorCtor = (): BarcodeDetectorCtor | null => {
    if (typeof window === 'undefined') return null;
    const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    return typeof ctor === 'function' ? ctor : null;
  };

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const handleDecodedValue = useCallback(
    (rawValue: string) => {
      const parsed = parseHandshakeQrPayload(rawValue);
      if (!parsed) {
        setErrorMessage('QR terbaca, tetapi formatnya bukan tautan/kode sesi SOAP BantuSehat.');
        return false;
      }
      stopCamera();
      setErrorMessage(null);
      setStatusMessage(`QR terdeteksi (Sesi ${parsed.sessionId.slice(0, 8)}…). Membuka ringkasan SOAP…`);
      onDetected(parsed.sessionId, parsed.pin);
      return true;
    },
    [onDetected, stopCamera],
  );

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      setErrorMessage(null);
      setStatusMessage(null);

      const Detector = getDetectorCtor();
      if (!Detector) {
        setErrorMessage(
          'Browser ini belum mendukung pemindai QR kamera bawaan (BarcodeDetector). Gunakan Chrome/Edge atau masukkan ID Sesi & PIN di atas.',
        );
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMessage('Akses kamera tidak tersedia pada browser/konteks ini (pastikan HTTPS).');
        return;
      }

      stopCamera();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode } },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const detector = new Detector({ formats: ['qr_code'] });
        let scanning = false;

        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          if (!scanning && videoRef.current.readyState >= 2) {
            scanning = true;
            try {
              const codes = await detector.detect(videoRef.current);
              const first = codes.find((code) => Boolean(code.rawValue));
              if (first?.rawValue && handleDecodedValue(first.rawValue)) {
                return;
              }
            } catch {
              // Abaikan frame gagal deteksi.
            } finally {
              scanning = false;
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        stopCamera();
        setErrorMessage(
          err instanceof Error
            ? `Kamera gagal dibuka: ${err.message}`
            : 'Izin kamera ditolak atau kamera tidak ditemukan.',
        );
      }
    },
    [handleDecodedValue, stopCamera],
  );

  const handleToggleFacing = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      void startCamera(next);
    }
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage('Memindai gambar QR…');

    const Detector = getDetectorCtor();
    if (!Detector) {
      setStatusMessage(null);
      setErrorMessage(
        'Browser ini belum mendukung pembacaan QR gambar bawaan (BarcodeDetector). Gunakan Chrome/Edge atau masukkan ID Sesi & PIN di atas.',
      );
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      bitmap.close();

      const first = codes.find((code) => Boolean(code.rawValue));
      if (!first?.rawValue) {
        setStatusMessage(null);
        setErrorMessage('QR Code tidak ditemukan pada gambar tersebut. Pastikan gambar jelas dan tidak terpotong.');
        return;
      }
      handleDecodedValue(first.rawValue);
    } catch {
      setStatusMessage(null);
      setErrorMessage('Gagal membaca gambar QR. Coba unggah foto/tangkapan layar yang lebih jelas.');
    }
  };

  return (
    <FrostedGlassCard
      radius={28}
      padding="p-5 sm:p-6"
      className="bg-white/80 ring-1 ring-white/90"
    >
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
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              e.target.value = '';
              void handleImageUpload(file);
            }}
          />
        </div>
      </div>

      {cameraActive && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-sky-200 bg-navy-950">
          <video
            ref={videoRef}
            playsInline
            muted
            className="aspect-video w-full object-cover"
          />
        </div>
      )}

      {statusMessage && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          {statusMessage}
        </p>
      )}
      {errorMessage && (
        <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
          {errorMessage}
        </p>
      )}
    </FrostedGlassCard>
  );
}
