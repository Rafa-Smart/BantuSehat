import type { ReactNode } from 'react';
import { WorkspacePublicFrame } from '../workspace/workspace-public-frame';
import { PublicFooter } from './public-footer';
import { PublicNavbar } from './public-navbar';

export function PublicDetailLayout({ children, footer = false }: { children: ReactNode; footer?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas-bg text-text-main">
      <PublicNavbar />
      <div className="flex-1 pb-8 sm:pb-12">
        <WorkspacePublicFrame>{children}</WorkspacePublicFrame>
      </div>
      {footer && <PublicFooter />}
    </div>
  );
}
