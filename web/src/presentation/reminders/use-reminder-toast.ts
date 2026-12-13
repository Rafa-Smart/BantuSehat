'use client';

import { useState } from 'react';

export function useReminderToast() {
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  return { toastMessage, showToast };
}
