import type { ReactNode } from 'react';
import { WorkspaceMobileTools } from './workspace-mobile-tools';

export const workspaceHeaderAction =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/35 px-3.5 py-2 text-center text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60';

export const workspacePrimaryAction =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-3.5 py-2 text-center text-sm font-bold text-navy-900 transition-colors hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

interface WorkspacePageHeaderProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  titleAction?: ReactNode;
  details?: ReactNode;
}

export function WorkspacePageHeader({
  title,
  eyebrow,
  description,
  actions,
  titleAction,
  details,
}: WorkspacePageHeaderProps) {
  const copy = (
    <>
      {eyebrow ? (
        <p className="mb-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-sky-200">{eyebrow}</p>
      ) : null}
      <h1 className="break-words text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{title}</h1>
      {description ? (
        <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-sky-100">{description}</p>
      ) : null}
    </>
  );

  return (
    <header
      data-workspace-header
      className="w-full shrink-0 rounded-2xl bg-navy-900 px-4 py-4 text-white sm:px-6 sm:py-5 xl:px-7"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className={titleAction ? 'flex min-w-0 flex-1 items-start justify-between gap-3' : 'min-w-0'}>
          {titleAction ? <div className="min-w-0">{copy}</div> : copy}
          {titleAction}
        </div>
        <div className="flex flex-wrap items-center gap-2 empty:hidden md:max-w-[55%] md:shrink-0 md:justify-end">
          {actions}
          <WorkspaceMobileTools />
        </div>
      </div>
      {details ? <div className="mt-4 border-t border-white/20 pt-3">{details}</div> : null}
    </header>
  );
}
