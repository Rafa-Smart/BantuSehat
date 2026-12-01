import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { VideoCallScreen } from '@/presentation/community/video-call-screen';

export const metadata: Metadata = { title: 'Konsultasi Video — BantuSehat' };
export default async function ConsultationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AppShell currentPath="/app/konsultasi" title="Konsultasi"><VideoCallScreen appointmentId={id} /></AppShell>;
}
