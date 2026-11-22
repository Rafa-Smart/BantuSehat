export function isSpeechRecognitionSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
  );
}

export interface SpeechRecognitionCallbacks {
  onResult: (text: string, isFinal: boolean) => void;
  onError: (errorMsg: string) => void;
  onEnd: () => void;
}

export interface SpeechRecognizerController {
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: {
    resultIndex: number;
    results: {
      length: number;
      [index: number]: {
        isFinal: boolean;
        0: { transcript: string };
      };
    };
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export function createSpeechRecognizer(
  callbacks: SpeechRecognitionCallbacks,
): SpeechRecognizerController {
  if (!isSpeechRecognitionSupported()) {
    callbacks.onError('Pengenalan suara tidak didukung oleh browser ini.');
    return {
      start: () => callbacks.onError('Pengenalan suara tidak didukung oleh browser ini.'),
      stop: () => {},
      abort: () => {},
    };
  }

  const RecognitionClass =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!RecognitionClass) {
    callbacks.onError('Pengenalan suara tidak tersedia.');
    return {
      start: () => callbacks.onError('Pengenalan suara tidak tersedia.'),
      stop: () => {},
      abort: () => {},
    };
  }

  try {
    const recognition = new RecognitionClass();
    recognition.lang = 'id-ID';
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const item = event.results[i];
        if (!item) continue;
        const transcript = item[0]?.transcript ?? '';
        if (item.isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      const resultText = (finalTranscript || interimTranscript).trim();
      if (resultText.length > 0) {
        callbacks.onResult(resultText, finalTranscript.length > 0);
      }
    };

    recognition.onerror = (event) => {
      const errorMap: Record<string, string> = {
        'not-allowed': 'Izin mikrofon ditolak. Izinkan akses mikrofon di pengaturan browser.',
        'no-speech': 'Tidak ada suara yang terdeteksi. Silakan coba berbicara lagi.',
        'network': 'Terjadi gangguan jaringan saat pengenalan suara.',
      };
      const message = errorMap[event.error] || `Input suara berhenti: ${event.error}`;
      callbacks.onError(message);
    };

    recognition.onend = () => {
      callbacks.onEnd();
    };

    return {
      start: () => {
        try {
          recognition.start();
        } catch {
          // Ignore if already started
        }
      },
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // Ignore if already stopped
        }
      },
      abort: () => {
        try {
          recognition.abort();
        } catch {
          // Ignore if already aborted
        }
      },
    };
  } catch {
    callbacks.onError('Mikrofon belum bisa digunakan di perangkat ini.');
    return {
      start: () => callbacks.onError('Mikrofon belum bisa digunakan di perangkat ini.'),
      stop: () => {},
      abort: () => {},
    };
  }
}
