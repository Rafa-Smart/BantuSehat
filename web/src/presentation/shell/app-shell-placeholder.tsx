import { LoadingSkeleton } from '../components/loading-skeleton';

export function AppShellPlaceholder({ checkingProfile = false }: { checkingProfile?: boolean }) {
  return (
    <LoadingSkeleton variant="page" count={2} label={checkingProfile ? 'Menyiapkan halaman Anda' : 'Memuat halaman'} />
  );
}

export function SideNavPlaceholder({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat navigasi" className="space-y-2 px-1 pt-3">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex h-9 items-center gap-3 rounded-xl px-2" aria-hidden="true">
          <span className="size-7 shrink-0 rounded-lg bg-slate-200/75" />
          {!collapsed && <span className={`h-3 rounded bg-slate-200/75 ${index % 3 === 0 ? 'w-20' : 'w-28'}`} />}
        </div>
      ))}
    </div>
  );
}

export function MobileDockPlaceholder() {
  return (
    <nav
      aria-label="Navigasi utama"
      aria-busy="true"
      className="pointer-events-none fixed inset-x-3 bottom-[max(.75rem,env(safe-area-inset-bottom))] z-50 mx-auto flex min-h-16 max-w-md items-center justify-around rounded-3xl border border-slate-200 bg-white"
    >
      {Array.from({ length: 4 }, (_, index) => (
        <span key={index} className="size-8 rounded-xl bg-slate-200" aria-hidden="true" />
      ))}
    </nav>
  );
}
