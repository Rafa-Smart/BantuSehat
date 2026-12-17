import { EarlyDetectionHub } from '@/presentation/early-detection/early-detection-hub';
import { AppShell } from '@/presentation/shell/app-shell';

export default function DeteksiDiniPage() {
  return <AppShell currentPath="/app/deteksi-dini"><EarlyDetectionHub /></AppShell>;
}
