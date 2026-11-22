import { describe, expect, it } from 'vitest';
import { ServerConfigDialog } from '@/presentation/home/server-config-dialog';
import { render } from '../helpers/render';

describe('ServerConfigDialog Component', () => {
  it('renders modal with server status, upstream info, and close action', () => {
    const res = render(
      <ServerConfigDialog
        isOpen={true}
        onClose={() => {}}
        currentUpstream="https://rafasmart-medicore-ai-backend.hf.space"
      />,
    );

    // Title & Dialog Attributes
    expect(res.hasText('Konfigurasi & Status Server')).toBe(true);
    expect(res.hasRole('dialog')).toBe(true);
    expect(res.hasAria('modal', 'true')).toBe(true);

    // Upstream & Status Details
    expect(res.hasText('Backend Upstream (Hugging Face)')).toBe(true);
    expect(res.hasText('https://rafasmart-medicore-ai-backend.hf.space')).toBe(true);
    expect(res.hasText('BFF Proxy Lokal Aktif')).toBe(true);
    expect(res.hasText('Tutup')).toBe(true);
  });

  it('does not render when isOpen is false', () => {
    const res = render(
      <ServerConfigDialog
        isOpen={false}
        onClose={() => {}}
      />,
    );

    expect(res.html).toBe('');
  });
});
