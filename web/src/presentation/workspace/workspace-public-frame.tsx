import type { ReactNode } from 'react';

export function WorkspacePublicFrame({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[100rem] space-y-5 px-[clamp(1rem,2vw,2rem)] py-4 md:py-5">
      {children}
    </main>
  );
}
