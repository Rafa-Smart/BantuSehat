import type { ReactNode } from 'react';
import { WorkspacePublicFrame } from '../workspace/workspace-public-frame';
import { PublicFooter } from './public-footer';
import { PublicNavbar } from './public-navbar';
import './public-detail-mobile.css';

interface PublicDetailLayoutProps {
  children: ReactNode;
  footer?: boolean;
  /** false: halaman memakai headernya sendiri tanpa navbar situs di atasnya. */
  navbar?: boolean;
}

export function PublicDetailLayout({ children, footer = false, navbar = true }: PublicDetailLayoutProps) {
  return (
    <div className="public-detail flex min-h-dvh flex-col bg-canvas-bg text-text-main">
      {navbar && <PublicNavbar />}
      <div className="flex-1 pb-8 sm:pb-12">
        <WorkspacePublicFrame>{children}</WorkspacePublicFrame>
      </div>
      {footer && <PublicFooter />}
    </div>
  );
}
