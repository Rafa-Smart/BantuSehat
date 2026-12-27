'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { workspaceHeaderAction } from '../workspace/workspace-page-header';

/** Halaman asal di aplikasi ini (bukan /sos sendiri); null bila dibuka langsung. */
function previousAppPath(): string | null {
  if (typeof document === 'undefined' || !document.referrer) return null;
  try {
    const url = new URL(document.referrer);
    if (url.origin !== window.location.origin || url.pathname.startsWith('/sos')) return null;
    return url.pathname;
  } catch {
    return null;
  }
}

/** Kembali ke halaman sebelum SOS (wawancara, scan, AI, dll.) agar pekerjaan bisa dilanjutkan; bila tak ada, ke Beranda. */
export function SosBackLink() {
  const [from, setFrom] = useState<string | null>(null);
  useEffect(() => {
    const path = previousAppPath();
    const timer = window.setTimeout(() => setFrom(path), 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (from) {
    return (
      <button type="button" onClick={() => window.history.back()} className={workspaceHeaderAction}>
        ← Kembali ke halaman sebelumnya
      </button>
    );
  }
  return <Link href="/app" className={workspaceHeaderAction}>← Kembali ke Beranda</Link>;
}
