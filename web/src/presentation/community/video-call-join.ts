import { communityRequest, type JoinCredentials } from '@/composition/community';
import type { VideoCallSession } from './use-video-call';

export async function joinConsultation(session: VideoCallSession, appointmentId: string) {
  const {
    container, callRef, remoteJoinedOnceRef, joining, active, setJoining, setMessage, setRemoteOnline,
    setStartsAt, setExpiresAt, setActive,
  } = session;
  if (joining || active || !container.current) return;
  setJoining(true);
  setMessage('');
  remoteJoinedOnceRef.current = false;
  setRemoteOnline(false);
  try {
    const credentials = await communityRequest<JoinCredentials>(
      `/appointments/${appointmentId}/join`,
      { method: 'POST' },
    );
    if (credentials.starts_at) setStartsAt(credentials.starts_at);
    setExpiresAt(credentials.expires_at);
    const Daily = (await import('@daily-co/daily-js')).default;
    const call = Daily.createFrame(container.current, {
      showLeaveButton: true,
      showFullscreenButton: true,
      iframeStyle: {
        width: '100%',
        height: '100%',
        border: '0',
        borderRadius: '20px',
      },
    });
    callRef.current = call;
    call.on('participant-joined', (event) => {
      if (event && 'participant' in event && event.participant && !event.participant.local) {
        remoteJoinedOnceRef.current = true;
        setRemoteOnline(true);
      }
    });
    call.on('participant-left', () => {
      const counts = call.participantCounts();
      const remoteCount = Math.max(0, (counts?.present ?? 1) - 1);
      setRemoteOnline(remoteCount > 0);
      if (remoteCount === 0 && remoteJoinedOnceRef.current) {
        setMessage('Lawan bicara meninggalkan ruang video. Klik "Akhiri panggilan" jika sesi sudah selesai.');
      }
    });
    call.on('left-meeting', () => {
      setActive(false);
      setRemoteOnline(false);
      setMessage((prev) => prev || 'Panggilan selesai.');
      if (callRef.current === call) {
        callRef.current = null;
        void call.destroy();
      }
    });
    call.on('camera-error', () => {
      setMessage(
        'Kamera atau mikrofon belum diizinkan browser. Aktifkan izin kamera & mikrofon di bilah alamat lalu coba masuk lagi.',
      );
    });
    call.on('error', (event) => {
      const detail =
        event && typeof event === 'object' && 'errorMsg' in event && typeof event.errorMsg === 'string'
          ? event.errorMsg
          : 'Terjadi gangguan koneksi video.';
      setMessage(detail);
    });
    await call.join({ url: credentials.room_url, token: credentials.token });
    const counts = call.participantCounts();
    if ((counts?.present ?? 1) > 1) {
      remoteJoinedOnceRef.current = true;
      setRemoteOnline(true);
    }
    setActive(true);
  } catch (cause) {
    setMessage(cause instanceof Error ? cause.message : 'Ruang video belum dapat dibuka.');
    await callRef.current?.destroy();
    callRef.current = null;
  } finally {
    setJoining(false);
  }
}
