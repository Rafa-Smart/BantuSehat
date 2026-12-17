import { WorkspacePublicFrame } from '@/presentation/workspace/workspace-public-frame';
import { MotorScreeningScreen } from '@/presentation/motor/motor-screening-screen';

export default function MotorScreeningPage() {
  return (
    <div className="min-h-dvh bg-canvas-bg">
      <WorkspacePublicFrame><MotorScreeningScreen /></WorkspacePublicFrame>
    </div>
  );
}
