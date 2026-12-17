import { AppShellFrame } from '@/presentation/shell/app-shell-frame';
import { AppShellPlaceholder, MobileDockPlaceholder, SideNavPlaceholder } from '@/presentation/shell/app-shell-placeholder';
import styles from '@/presentation/shell/app-shell-layout.module.css';

export default function AppLoading() {
  return (
    <AppShellFrame
      dock={<MobileDockPlaceholder />}
      sidebar={
        <aside className="rounded-2xl border border-slate-200 bg-white p-3">
          <div className="mb-3 flex items-center gap-3 px-2 py-3" aria-hidden="true">
            <span className="size-10 rounded-xl bg-sky-100" />
            <span className="h-4 w-24 rounded bg-slate-200" />
          </div>
          <SideNavPlaceholder />
        </aside>
      }
    >
      <main className={styles.content} data-with-nav="true">
        <AppShellPlaceholder />
      </main>
    </AppShellFrame>
  );
}
