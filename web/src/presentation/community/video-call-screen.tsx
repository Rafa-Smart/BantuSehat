'use client';

import { deriveVideoCallView } from '@/domain/community/video-call-view';
import { markCompleted, saveDoctorNote } from './video-call-actions';
import { VideoCallControls } from './video-call-controls';
import { VideoCallHeader } from './video-call-header';
import { joinConsultation } from './video-call-join';
import { VideoCallSidePanel } from './video-call-side-panel';
import { VideoCallStage } from './video-call-stage';
import { useVideoCall } from './use-video-call';

export function VideoCallScreen({ appointmentId }: { appointmentId: string }) {
  const session = useVideoCall(appointmentId);
  const {
    container, message, joining, active, appointment, me, completing, doctorNote, setDoctorNote,
    savingNote, shareNote, setShareNote, remoteOnline, peerMicOn, selfMic, nowMs, startsAt, expiresAt, leave,
  } = session;
  const view = deriveVideoCallView({ appointment, me, startsAt, expiresAt, nowMs });
  const { isDoctorOwner } = view;

  return (
    <div className="w-full space-y-4">
      <VideoCallHeader appointment={appointment} view={view} active={active} remoteOnline={remoteOnline} peerMicOn={peerMicOn} selfMic={selfMic} />

      {(message || session.detailError) && (
        <p role="status" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm text-navy-900">
          {message || session.detailError}
          {session.detailError && (
            <button type="button" onClick={session.retryDetails} className="ml-2 font-semibold underline">Muat ulang detail</button>
          )}
        </p>
      )}

      <div className={`grid items-start gap-5 ${appointment ? 'xl:grid-cols-[minmax(0,1.4fr)_minmax(26rem,1fr)]' : ''}`}>
        <div className="min-w-0 space-y-3">
          <VideoCallStage container={container} appointment={appointment} view={view} active={active} joining={joining} loadingDetails={!appointment && !session.detailError} />

          <VideoCallControls
            joining={joining}
            active={active}
            canJoinNow={view.canJoinNow}
            canComplete={view.canComplete}
            completing={completing}
            onJoin={() => joinConsultation(session, appointmentId)}
            onLeave={() => leave()}
            onComplete={() => markCompleted(session, appointmentId)}
          />
        </div>
        {appointment && (
          <VideoCallSidePanel
            appointmentId={appointmentId}
            appointment={appointment}
            isDoctorOwner={isDoctorOwner}
            notes={{
              doctorNote, setDoctorNote, shareNote, setShareNote, savingNote,
              onSaveNote: () => saveDoctorNote(session, appointmentId),
            }}
          />
        )}
      </div>
    </div>
  );
}
