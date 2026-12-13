'use client';

import { useEffect, useRef, useState } from 'react';
import { inferClinicalReferralSource } from '@/domain/chat/chat-prefill';
import { consumeScanChatHandoff } from '@/composition/scanner';

/** Teks yang sedang diketik beserta sumber rujukan klinisnya; prefill URL atau handoff scanner mengisinya sekali. */
export function useChatDraft(prefill: string | null | undefined) {
  const prefillHandled = useRef(false);
  const [text, setText] = useState('');
  const [clinicalReferralSource, setClinicalReferralSource] = useState<string | null>(() =>
    inferClinicalReferralSource(prefill),
  );

  useEffect(() => {
    if (prefillHandled.current) return;
    let nextText: string | null = null;
    let nextSource: string | null = null;
    if (prefill) {
      prefillHandled.current = true;
      nextText = prefill;
    } else {
      const handoff = consumeScanChatHandoff();
      if (handoff) {
        prefillHandled.current = true;
        nextText = handoff.prompt;
        nextSource = handoff.referralSource;
      }
    }
    if (!nextText) return;
    const timer = window.setTimeout(() => {
      setText(nextText ?? '');
      if (nextSource) setClinicalReferralSource(nextSource);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [prefill]);

  return { text, setText, clinicalReferralSource, setClinicalReferralSource };
}
