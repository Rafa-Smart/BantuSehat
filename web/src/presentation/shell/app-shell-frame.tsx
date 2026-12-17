import type { ReactNode } from 'react';
import styles from './app-shell-layout.module.css';

interface AppShellFrameProps {
  collapsed?: boolean;
  highContrast?: boolean;
  sidebar?: ReactNode;
  dock?: ReactNode;
  children: ReactNode;
}

export function AppShellFrame({ collapsed, highContrast, sidebar, dock, children }: AppShellFrameProps) {
  return (
    <div
      className={styles.frame}
      data-nav={Boolean(sidebar)}
      data-nav-collapsed={collapsed}
      data-high-contrast={highContrast || undefined}
    >
      {sidebar && <div className="hidden min-w-0 px-2 py-3 md:block print:hidden">{sidebar}</div>}
      <div className="flex min-w-0 flex-col">
        {children}
        {dock && <div className="md:hidden print:hidden">{dock}</div>}
      </div>
    </div>
  );
}
