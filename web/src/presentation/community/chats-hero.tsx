import Link from 'next/link';
import { WorkspacePageHeader, workspaceHeaderAction } from '../workspace/workspace-page-header';

export function ChatsHero() {
  return (
    <WorkspacePageHeader
      title="Chats"
      description="Percakapan pribadi dengan anggota komunitas."
      actions={
        <Link href="/komunitas" className={workspaceHeaderAction}>
          Kembali ke komunitas <span aria-hidden="true">↗</span>
        </Link>
      }
    />
  );
}
