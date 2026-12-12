'use client';

import { ScanProfileToggle } from '@/presentation/scanner/scan-profile-toggle';
import { useScanProfilePreference } from '@/presentation/scanner/use-scan-profile-preference';

/** Opt-in profil medis untuk chat; memakai preferensi yang sama dengan scan agar konsisten di semua fitur. */
export function ChatProfileToggle() {
  const [includeProfile, setIncludeProfile] = useScanProfilePreference();
  return <ScanProfileToggle checked={includeProfile} onChange={setIncludeProfile} />;
}
