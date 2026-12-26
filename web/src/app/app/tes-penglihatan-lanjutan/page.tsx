import { WorkspacePublicFrame } from '@/presentation/workspace/workspace-public-frame';
import { VisionSuiteScreen } from '@/presentation/vision/vision-suite-screen';

export default async function VisionSuitePage({ searchParams }: { searchParams: Promise<{ tes?: string }> }) {
  const { tes } = await searchParams;
  return (
    <div className="min-h-dvh bg-canvas-bg">
      <WorkspacePublicFrame><VisionSuiteScreen initialTab={tes} /></WorkspacePublicFrame>
    </div>
  );
}
