import { WorkspacePublicFrame } from '@/presentation/workspace/workspace-public-frame';
import { VisionSuiteScreen } from '@/presentation/vision/vision-suite-screen';

export default function VisionSuitePage() {
  return (
    <div className="min-h-dvh bg-canvas-bg">
      <WorkspacePublicFrame><VisionSuiteScreen /></WorkspacePublicFrame>
    </div>
  );
}
