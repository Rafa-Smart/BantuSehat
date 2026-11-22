export function plainTextForSpeech(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function plainTextForCopy(value: string): string {
  return value
    .replace(/^[ \t]*#{1,4}[ \t]+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export interface SpeakOptions {
  onEnd?: () => void;
  onError?: () => void;
}

export interface SpeechPlaybackController {
  cancel: () => void;
}

export function speakText(text: string, options?: SpeakOptions): SpeechPlaybackController {
  if (!isSpeechSynthesisSupported()) {
    options?.onError?.();
    return { cancel: () => {} };
  }

  const cleaned = plainTextForSpeech(text);
  if (cleaned.length === 0) {
    options?.onEnd?.();
    return { cancel: () => {} };
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'id-ID';
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    utterance.onend = () => {
      options?.onEnd?.();
    };

    utterance.onerror = () => {
      options?.onError?.();
    };

    window.speechSynthesis.speak(utterance);

    return {
      cancel: () => {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore cancellation errors
        }
      },
    };
  } catch {
    options?.onError?.();
    return { cancel: () => {} };
  }
}
