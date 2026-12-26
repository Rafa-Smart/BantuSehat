import type { ReactNode } from 'react';
import { WorkspacePublicFrame } from '../workspace/workspace-public-frame';
import { PublicFooter } from './public-footer';
import { PublicNavbar } from './public-navbar';
import './public-detail-mobile.css';

interface PublicDetailLayoutProps {
  children: ReactNode;
  /** Footer seragam; default tampil di semua halaman publik. */
  footer?: boolean;
  /** false: layar sudah membawa bingkai <main> sendiri (SOS, Komunitas). */
  frame?: boolean;
  /** false: halaman memakai headernya sendiri tanpa navbar situs di atasnya. */
  navbar?: boolean;
}

export function PublicDetailLayout({ children, footer = true, navbar = true, frame = true }: PublicDetailLayoutProps) {
  return (
    <div className="public-detail flex min-h-dvh flex-col bg-canvas-bg text-text-main">
      {navbar && <PublicNavbar />}
      <div className="flex-1 pb-8 sm:pb-12">
        {frame ? <WorkspacePublicFrame>{children}</WorkspacePublicFrame> : children}
      </div>
      {footer && <PublicFooter />}
    </div>
  );
}
