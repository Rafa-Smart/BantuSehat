import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { useRouter } from 'next/navigation';
import { useShellRole } from '@/presentation/shell/use-shell-session';

function RoleProbe({ path }: { path: string }) {
  const role = useShellRole(path, true, {} as ReturnType<typeof useRouter>);
  return <div>{role.isDoctorRole ? 'dokter' : role.isPatientRole ? 'pasien' : 'menunggu'}</div>;
}

describe('render awal peran shell', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(['/app', '/app/dokter'])('sama di server dan browser untuk %s', (path) => {
    const serverHtml = renderToString(<RoleProbe path={path} />);
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (key: string) => key === 'healty_member_role_v1' ? 'patient' : null,
      },
    });
    const browserFirstHtml = renderToString(<RoleProbe path={path} />);
    expect(browserFirstHtml).toBe(serverHtml);
  });
});
