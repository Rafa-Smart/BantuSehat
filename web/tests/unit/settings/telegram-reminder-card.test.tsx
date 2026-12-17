import { describe, expect, it } from 'vitest';
import { TelegramReminderCard } from '@/presentation/settings/telegram-reminder-card';
import { render } from '../helpers/render';

describe('TelegramReminderCard', () => {
  it('shows Telegram Login Widget without phone-required notice when phone is not saved (Telegram asks for the number)', () => {
    const res = render(
      <TelegramReminderCard
        skipInitialFetch
        initialStatus={{
          phone_number: null,
          has_phone_number: false,
          timezone: 'Asia/Jakarta',
          bot_username: 'BantuSehatBot',
          bot_configured: true,
          is_linked: false,
          telegram_username: null,
          telegram_first_name: null,
          telegram_notifications_enabled: false,
          telegram_linked_at: null,
        }}
      />,
    );

    expect(res.html).toContain('data-testid="telegram-login-widget"');
    expect(res.html).not.toContain('data-testid="telegram-phone-required-notice"');
    expect(res.hasText('Nomor HP belum tersimpan')).toBe(false);
  });

  it('renders Telegram Login Widget once phone number is saved and not yet linked', () => {
    const res = render(
      <TelegramReminderCard
        skipInitialFetch
        initialStatus={{
          phone_number: '+6281234567890',
          has_phone_number: true,
          timezone: 'Asia/Jakarta',
          bot_username: 'BantuSehatBot',
          bot_configured: true,
          is_linked: false,
          telegram_username: null,
          telegram_first_name: null,
          telegram_notifications_enabled: false,
          telegram_linked_at: null,
        }}
      />,
    );

    expect(res.html).toContain('data-testid="telegram-login-widget"');
    expect(res.html).not.toContain('data-testid="telegram-phone-required-notice"');
    expect(res.html).toContain('BantuSehatBot');
  });

  it('renders connected controls (status, test, unlink) when Telegram is linked; toggle lives in preferences', () => {
    const res = render(
      <TelegramReminderCard
        skipInitialFetch
        initialStatus={{
          phone_number: '+6281234567890',
          has_phone_number: true,
          timezone: 'Asia/Jakarta',
          bot_username: 'BantuSehatBot',
          bot_configured: true,
          is_linked: true,
          telegram_username: 'rafa_sehat',
          telegram_first_name: 'Rafa',
          telegram_notifications_enabled: true,
          telegram_linked_at: '2026-11-28T04:00:00Z',
        }}
      />,
    );

    expect(res.hasText('@rafa_sehat')).toBe(true);
    expect(res.hasText('Pengingat Telegram aktif')).toBe(true);
    expect(res.html).not.toContain('Notifikasi Aktif');
    expect(res.hasText('Kirim Tes Notifikasi')).toBe(true);
    expect(res.hasText('Putuskan Telegram')).toBe(true);
    expect(res.html).not.toContain('data-testid="telegram-login-widget"');
  });
});
