import type { ReactNode } from 'react';

export function VideoRoomLink({ appointmentId, className, children }: {
  appointmentId: string;
  className?: string;
  children: ReactNode;
}) {
  // A document navigation applies the room's media policy instead of retaining the previous page's policy.
  return <a href={`/app/konsultasi/${encodeURIComponent(appointmentId)}`} className={className}>{children}</a>;
}
