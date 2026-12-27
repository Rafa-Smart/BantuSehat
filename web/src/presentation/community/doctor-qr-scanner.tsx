'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createQrDecoder } from '../handshake/qr-frame-decoder';

/** Ubah galat kamera browser menjadi petunjuk yang bisa langsung dilakukan dokter. */
export function describeCameraError(error: unknown): string {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'Kamera hanya bisa dipakai lewat alamat HTTPS (atau localhost). Buka BantuSehat lewat alamat https, atau pakai Upload gambar QR.';
  }
  const name = error instanceof DOMException || error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Izin kamera diblokir. Klik ikon gembok di address bar, izinkan Kamera, lalu tekan Coba lagi.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'Tidak ada kamera yang terdeteksi di perangkat ini. Pakai Upload gambar QR atau tempel tautannya.';
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'Kamera sedang dipakai aplikasi atau tab lain. Tutup yang lain lalu tekan Coba lagi.';
  }
  return 'Kamera belum dapat dibuka. Tekan Coba lagi, atau pakai Upload gambar QR.';
}

interface DoctorQrScannerProps {
  /** Mengembalikan true bila teks QR diterima (pemindaian berhenti); false bila bukan QR SOAP. */
  onValue: (value: string) => boolean;
}

export function DoctorQrScanner({ onValue }: DoctorQrScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const onValueRef = useRef(onValue);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => { onValueRef.current = onValue; }, [onValue]);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: number | undefined;

    async function openStream(): Promise<MediaStream> {
      const media = navigator.mediaDevices;
      try {
        return await media.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      } catch (cause) {
        // Perangkat tanpa kamera belakang/pembatasan facingMode: coba kamera apa pun.
        if (cause instanceof DOMException && cause.name === 'OverconstrainedError') {
          return media.getUserMedia({ video: true, audio: false });
        }
        throw cause;
      }
    }

    async function start() {
      setReady(false); setError(null); setHint(null);
      if (!navigator.mediaDevices?.getUserMedia) { setError(describeCameraError(null)); return; }
      try {
        stream = await openStream();
        const video = videoRef.current;
        if (stopped || !video) { stream.getTracks().forEach((track) => track.stop()); return; }
        video.srcObject = stream;
        await video.play();
        if (stopped) return;
        setReady(true);
        const decoder = createQrDecoder();
        let busy = false;
        timer = window.setInterval(async () => {
          if (busy || stopped || !videoRef.current || videoRef.current.readyState < 2) return;
          busy = true;
          try {
            const value = await decoder.decode(videoRef.current);
            if (value && !stopped) {
              if (onValueRef.current(value)) return;
              setHint('QR terbaca, tetapi bukan tautan SOAP BantuSehat. Minta pasien menampilkan QR SOAP dari aplikasinya.');
            }
          } catch { /* bingkai belum siap */ } finally { busy = false; }
        }, 400);
      } catch (cause) {
        if (!stopped) setError(describeCameraError(cause));
      }
    }

    void start();
    return () => {
      stopped = true;
      if (timer) window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [attempt]);

  const readImage = useCallback(async (file: File | null) => {
    if (!file) return;
    setHint(null);
    try {
      const bitmap = await createImageBitmap(file);
      const value = await createQrDecoder().decode(bitmap);
      bitmap.close();
      if (!value) { setHint('QR tidak ditemukan pada gambar. Pastikan gambar jelas dan tidak terpotong.'); return; }
      if (!onValueRef.current(value)) setHint('QR terbaca, tetapi bukan tautan SOAP BantuSehat.');
    } catch { setHint('Gambar tidak dapat dibaca. Coba foto atau tangkapan layar yang lebih jelas.'); }
  }, []);

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl bg-slate-900">
        {/* Video selalu ada di DOM agar ref siap sebelum kamera dibuka. */}
        <video ref={videoRef} autoPlay playsInline muted className={`aspect-video max-h-72 w-full object-cover ${ready ? '' : 'invisible'}`} />
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center text-sm text-white">
            {error ? (
              <>
                <p role="alert">{error}</p>
                <button type="button" onClick={() => setAttempt((n) => n + 1)} className="rounded-xl bg-white px-4 py-2 font-semibold text-navy-900">Coba lagi</button>
              </>
            ) : <p>Membuka kamera… jika muncul permintaan izin, pilih Izinkan.</p>}
          </div>
        )}
        {ready && <div aria-hidden="true" className="pointer-events-none absolute inset-0 m-auto size-44 rounded-2xl border-2 border-white/70" />}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => fileRef.current?.click()} className="rounded-xl border px-3 py-1.5 text-sm font-semibold">Upload gambar QR</button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0] ?? null; event.target.value = ''; void readImage(file); }} />
        {hint && <p role="status" className="text-sm text-amber-800">{hint}</p>}
      </div>
    </div>
  );
}
