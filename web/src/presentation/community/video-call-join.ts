import { communityRequest, type JoinCredentials } from '@/composition/community';
import { destroyCall, type VideoCallSession } from './use-video-call';

function callErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message
    : typeof error === 'object' && error !== null && 'errorMsg' in error && typeof error.errorMsg === 'string'
      ? error.errorMsg : null;
  if (message?.includes('account-missing-payment-method')) {
    return 'Layanan video sedang tidak tersedia. Hubungi dukungan BantuSehat untuk melanjutkan konsultasi.';
  }
  return message?.replace(/https?:\/\/\S+/g, '[alamat ruang]') || 'Ruang video belum dapat dibuka.';
}

/** Origin ruang Daily beserta semua host cadangannya, untuk atribut `allow` iframe. */
export function dailyRoomOrigins(room: URL): string[] {
  const base = room.hostname.replace(/\.(daily\.co|dailywebrtc\.com|dailywebrtc\.net)$/, '');
  return ['daily.co', 'dailywebrtc.com', 'dailywebrtc.net']
    .map((domain) => `${room.protocol}//${base}.${domain}`);
}

export async function joinConsultation(session: VideoCallSession, appointmentId: string) {
  const {
    container, callRef, attempts, remoteJoinedOnceRef, active, setJoining, setMessage, setRemoteOnline,
    setStartsAt, setExpiresAt, setActive, setPeerMicOn, setSelfMic, leave,
  } = session;
  const lifecycle = attempts.current;
  if (lifecycle.busy || active || !container.current) return;
  const attempt = ++lifecycle.sequence;
  lifecycle.busy = true;
  const isCurrent = () => lifecycle.sequence === attempt;
  let loadTimeout: number | undefined;
  setJoining(true);
  setMessage('');
  remoteJoinedOnceRef.current = false;
  setRemoteOnline(false);
  try {
    const credentials = await communityRequest<JoinCredentials>(
      `/appointments/${appointmentId}/join`,
      { method: 'POST' },
    );
    if (!isCurrent()) return;
    if (credentials.starts_at) setStartsAt(credentials.starts_at);
    setExpiresAt(credentials.expires_at);
    const Daily = (await import('@daily-co/daily-js')).default;
    const host = container.current;
    if (!isCurrent() || !host) return;
    const call = Daily.createFrame(host, {
      showLeaveButton: true,
      showFullscreenButton: true,
      iframeStyle: {
        width: '100%',
        height: '100%',
        border: '0',
        borderRadius: '20px',
      },
    });
    const iframe = call.iframe();
    if (iframe) {
      const room = new URL(credentials.room_url);
      // Daily dapat memuat ruang dari host cadangan (.dailywebrtc.com / .dailywebrtc.net). Semua harus
      // diizinkan, kalau tidak browser menolak mikrofon/kamera tanpa pesan dan suara kita tidak terkirim.
      const origins = dailyRoomOrigins(room).join(' ');
      iframe.allow = ['camera', 'microphone', 'autoplay', 'fullscreen']
        .map((feature) => `${feature} ${origins}`).join('; ');
    }
    callRef.current = call;
    const ownsCall = () => isCurrent() && callRef.current === call;
    loadTimeout = window.setTimeout(() => {
      if (ownsCall()) void leave('Ruang video belum merespons. Periksa koneksi lalu coba masuk lagi.');
    }, 25000);
    call.on('loaded', () => window.clearTimeout(loadTimeout));
    call.on('participant-joined', (event) => {
      if (!ownsCall()) return;
      if (event && 'participant' in event && event.participant && !event.participant.local) {
        remoteJoinedOnceRef.current = true;
        setRemoteOnline(true);
      }
    });
    call.on('participant-left', () => {
      if (!ownsCall()) return;
      const counts = call.participantCounts();
      const remoteCount = Math.max(0, (counts?.present ?? 1) - 1);
      setRemoteOnline(remoteCount > 0);
      if (remoteCount === 0 && remoteJoinedOnceRef.current) {
        setMessage('Lawan bicara meninggalkan ruang video. Klik "Akhiri panggilan" jika sesi sudah selesai.');
      }
    });
    call.on('participant-updated', (event) => {
      if (!ownsCall() || !event || !('participant' in event) || !event.participant) return;
      const audio = event.participant.tracks?.audio;
      if (!audio) return;
      if (event.participant.local) {
        setSelfMic(audio.state === 'blocked' ? 'blocked' : audio.state === 'off' ? 'off' : 'on');
        if (audio.state === 'blocked') {
          setMessage('Mikrofon Anda diblokir sehingga suara tidak terkirim ke lawan bicara. Izinkan mikrofon di bilah alamat browser (ikon gembok), pilih mikrofon yang benar, lalu muat ulang halaman.');
        }
        return;
      }
      setPeerMicOn(audio.state === 'playable' || audio.state === 'sendable' || audio.state === 'loading');
    });
    call.on('left-meeting', () => {
      if (!ownsCall()) return;
      lifecycle.sequence++;
      lifecycle.busy = false;
      callRef.current = null;
      setJoining(false);
      setActive(false);
      setRemoteOnline(false);
      setMessage((prev) => prev || 'Panggilan selesai.');
      void destroyCall(call);
    });
    call.on('camera-error', () => {
      if (!ownsCall()) return;
      setMessage(
        'Kamera atau mikrofon belum diizinkan browser. Aktifkan izin kamera & mikrofon di bilah alamat lalu coba masuk lagi.',
      );
    });
    call.on('error', (event) => {
      if (!ownsCall()) return;
      void leave(callErrorMessage(event));
    });
    await call.join({ url: credentials.room_url, token: credentials.token, startAudioOff: false, startVideoOff: false });
    if (!ownsCall()) return;
    const counts = call.participantCounts();
    if ((counts?.present ?? 1) > 1) {
      remoteJoinedOnceRef.current = true;
      setRemoteOnline(true);
    }
    try {
      // Hanya penanda status; kegagalan membacanya tidak boleh membatalkan panggilan.
      const local = call.participants().local?.tracks?.audio;
      if (local) setSelfMic(local.state === 'blocked' ? 'blocked' : local.state === 'off' ? 'off' : 'on');
    } catch {
      setSelfMic(null);
    }
    setActive(true);
  } catch (cause) {
    if (!isCurrent()) return;
    setMessage(callErrorMessage(cause));
    const failedCall = callRef.current;
    callRef.current = null;
    await destroyCall(failedCall);
  } finally {
    window.clearTimeout(loadTimeout);
    if (isCurrent()) {
      lifecycle.busy = false;
      setJoining(false);
    }
  }
}
