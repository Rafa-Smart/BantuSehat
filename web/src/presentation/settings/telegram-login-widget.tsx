'use client';

import { useEffect, useRef } from 'react';
import type { TelegramWidgetUser } from '@/data/settings/telegram-client';

declare global {
  interface Window {
    onBantuSehatTelegramAuth?: (user: TelegramWidgetUser) => void;
  }
}

export interface TelegramLoginWidgetProps {
  botUsername: string;
  onAuth: (user: TelegramWidgetUser) => void;
  buttonSize?: 'large' | 'medium' | 'small';
  cornerRadius?: number;
}

export function TelegramLoginWidget({
  botUsername,
  onAuth,
  buttonSize = 'large',
  cornerRadius = 12,
}: TelegramLoginWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onAuthRef = useRef(onAuth);

  useEffect(() => {
    onAuthRef.current = onAuth;
  }, [onAuth]);

  useEffect(() => {
    const cleanBot = botUsername.replace(/^@+/, '').trim();
    const container = containerRef.current;
    if (!container || !cleanBot) return;

    window.onBantuSehatTelegramAuth = (user: TelegramWidgetUser) => {
      // Only log metadata; never expose Telegram user IDs, hashes, or auth payloads.
      console.info('[TelegramWidget] Auth callback received', {
        hasUserId: Number.isInteger(user?.id) && user.id > 0,
        hasAuthDate: Number.isFinite(user?.auth_date),
        hasHash: typeof user?.hash === 'string' && user.hash.length > 0,
      });
      onAuthRef.current(user);
    };

    container.innerHTML = '';
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.setAttribute('data-telegram-login', cleanBot);
    script.setAttribute('data-size', buttonSize);
    script.setAttribute('data-radius', String(cornerRadius));
    script.setAttribute('data-request-access', 'write');
    script.setAttribute('data-onauth', 'onBantuSehatTelegramAuth(user)');

    console.info('[TelegramWidget] Loading widget', {
      botUsername: cleanBot,
      currentDomain: window.location.hostname,
      expectedBotFatherDomain: window.location.hostname,
      note: 'Set domain only in BotFather /setdomain (no https:// or path).',
    });

    script.onload = () => {
      console.info('[TelegramWidget] Telegram widget script loaded', {
        botUsername: cleanBot,
        currentDomain: window.location.hostname,
      });
    };

    script.onerror = (e) => {
      console.error('[TelegramWidget] Telegram widget script failed to load', {
        botUsername: cleanBot,
        currentDomain: window.location.hostname,
        eventType: typeof e === 'string' ? e : e.type,
        hint: 'Check network/ad blocker/CSP. A domain rejection may still happen after script load.',
      });
    };

    container.appendChild(script);

    return () => {
      container.innerHTML = '';
      delete window.onBantuSehatTelegramAuth;
    };
  }, [botUsername, buttonSize, cornerRadius]);

  return (
    // suppressHydrationWarning prevents React #418 hydration mismatch
    // because Telegram script modifies this div's innerHTML on client only
    <div
      ref={containerRef}
      data-testid="telegram-login-widget"
      className="min-h-[44px] flex items-center"
      suppressHydrationWarning
    />
  );
}
