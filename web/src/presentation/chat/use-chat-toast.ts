'use client';

import { useState } from 'react';

export function useChatToast() {
  const [feedback, setFeedback] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback(null);
    }, 3500);
  };

  return { feedback, showToast };
}
