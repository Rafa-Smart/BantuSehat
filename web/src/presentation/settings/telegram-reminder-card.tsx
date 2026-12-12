'use client';

import type { TelegramNotificationStatus } from '@/composition/settings';
import { TelegramCardHeader } from './telegram-card-header';
import { TelegramLinkPanel } from './telegram-link-panel';
import { TelegramStatusBanners } from './telegram-status-banners';
import { useTelegramStatus } from './use-telegram-status';

export interface TelegramReminderCardProps {
  initialStatus?: TelegramNotificationStatus | null;
  skipInitialFetch?: boolean;
}

const DEFAULT_BOT_USERNAME =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME) ||
  'BantuSehatBot';

export function TelegramReminderCard({
  initialStatus = null,
  skipInitialFetch = false,
}: TelegramReminderCardProps) {
  const {
    status,
    loading,
    linking,
    testing,
    error,
    notice,
    handleTelegramAuth,
    handleToggleEnabled,
    handleSendTest,
    handleUnlink,
  } = useTelegramStatus({ initialStatus, skipInitialFetch });

  const botUsername = status?.bot_username || DEFAULT_BOT_USERNAME;

  return (
    <section
      id="telegram"
      aria-labelledby="telegram-reminder-heading"
      className="settings-card w-full p-6 sm:p-7 flex flex-col justify-between space-y-5"
    >
      <TelegramCardHeader status={status} botUsername={botUsername} />

      <TelegramStatusBanners
        status={status}
        loading={loading}
        error={error}
        notice={notice}
        botUsername={botUsername}
      />

      <TelegramLinkPanel
        status={status}
        loading={loading}
        linking={linking}
        testing={testing}
        botUsername={botUsername}
        onAuth={handleTelegramAuth}
        onToggleEnabled={handleToggleEnabled}
        onSendTest={handleSendTest}
        onUnlink={handleUnlink}
      />
    </section>
  );
}
