'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { createQrDecoder } from './qr-frame-decoder';

function parseHandshakeQrPayload(raw: string): { sessionId: string; pin: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    const sid = url.searchParams.get('session_id') ?? url.searchParams.get('handshake_id') ?? url.searchParams.get('id') ?? '';
    const pin = url.searchParams.get('pin') ?? '';
    if (sid.trim() && pin.trim()) return { sessionId: sid.trim(), pin: pin.trim() };
  } catch { /* Bukan URL penuh */ }
  if (trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed) as Record<string, unknown>;
      const sid = String(json.session_id ?? json.handshake_id ?? json.id ?? '').trim();
      const pin = String(json.pin ?? '').trim();
      if (sid && pin) return { sessionId: sid, pin };
    } catch { /* Abaikan JSON tidak valid */ }
  }
  const [firstPart, secondPart] = trimmed.split(/[:|]/).map((item) => item.trim()).filter(Boolean);
  if (firstPart && secondPart && /^\d{4,8}$/.test(secondPart)) return { sessionId: firstPart, pin: secondPart };
  return null;
}

export function useWebQrScannerCard(onDetected: (sessionId: string, pin: string) => void) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    if (streamRef.current) { for (const t of streamRef.current.getTracks()) t.stop(); streamRef.current = null; }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const handleDecodedValue = useCallback((rawValue: string) => {
    const parsed = parseHandshakeQrPayload(rawValue);
    if (!parsed) { setErrorMessage('QR terbaca, tetapi formatnya bukan tautan/kode sesi SOAP BantuSehat.'); return false; }
    stopCamera(); setErrorMessage(null);
    setStatusMessage(`QR terdeteksi (Sesi ${parsed.sessionId.slice(0, 8)}…). Membuka ringkasan SOAP…`);
    onDetected(parsed.sessionId, parsed.pin);
    return true;
  }, [onDetected, stopCamera]);

  const startCamera = useCallback(async (mode: 'environment' | 'user') => {
    setErrorMessage(null); setStatusMessage(null);
    if (!navigator.mediaDevices?.getUserMedia) { setErrorMessage('Akses kamera tidak tersedia pada browser/konteks ini (pastikan HTTPS).'); return; }
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: mode } }, audio: false });
      streamRef.current = stream; setCameraActive(true);
      const video = videoRef.current; if (!video) return;
      video.srcObject = stream; await video.play();
      const decoder = createQrDecoder(); let scanning = false;
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        if (!scanning && videoRef.current.readyState >= 2) {
          scanning = true;
          try {
            const value = await decoder.decode(videoRef.current);
            if (value && handleDecodedValue(value)) return;
          } catch { /* Abaikan frame gagal */ } finally { scanning = false; }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      stopCamera();
      setErrorMessage(err instanceof Error ? `Kamera gagal dibuka: ${err.message}` : 'Izin kamera ditolak atau kamera tidak ditemukan.');
    }
  }, [handleDecodedValue, stopCamera]);

  const handleToggleFacing = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next); if (cameraActive) void startCamera(next);
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file) return;
    setErrorMessage(null); setStatusMessage('Memindai gambar QR…');
    try {
      const bitmap = await createImageBitmap(file);
      const value = await createQrDecoder().decode(bitmap); bitmap.close();
      if (!value) { setStatusMessage(null); setErrorMessage('QR Code tidak ditemukan pada gambar tersebut. Pastikan gambar jelas dan tidak terpotong.'); return; }
      handleDecodedValue(value);
    } catch { setStatusMessage(null); setErrorMessage('Gagal membaca gambar QR. Coba unggah foto/tangkapan layar yang lebih jelas.'); }
  };

  return { videoRef, fileInputRef, cameraActive, facingMode, statusMessage, errorMessage, startCamera, stopCamera, handleToggleFacing, handleImageUpload };
}
