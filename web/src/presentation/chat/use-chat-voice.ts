'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  type SpeechRecognizerController,
} from './speech-recognition';

const emptySubscribe = () => () => {};
const getVoiceSupportedSnapshot = () => isSpeechRecognitionSupported();
const getVoiceSupportedServerSnapshot = () => false;

/** Input suara (STT). Deteksi kemampuan browser reaktif tanpa render bertingkat. */
export function useChatVoice(
  setText: (updater: (prev: string) => string) => void,
  showToast: (msg: string) => void,
) {
  const isVoiceSupported = useSyncExternalStore(
    emptySubscribe,
    getVoiceSupportedSnapshot,
    getVoiceSupportedServerSnapshot,
  );
  const [isListening, setIsListening] = useState(false);
  const recognizerRef = useRef<SpeechRecognizerController | null>(null);

  const stopListening = () => {
    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
    }
  };

  const handleToggleVoice = () => {
    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
      return;
    }

    if (!isVoiceSupported) {
      showToast('Browser ini belum mendukung pengenalan suara.');
      return;
    }

    const recognizer = createSpeechRecognizer({
      onResult: (transcript, isFinal) => {
        setText((prev) => {
          const prefix = prev.trim().length > 0 ? `${prev.trim()} ` : '';
          return `${prefix}${transcript}`;
        });
        if (isFinal) {
          setIsListening(false);
        }
      },
      onError: (errMsg) => {
        setIsListening(false);
        showToast(errMsg);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    recognizerRef.current = recognizer;
    setIsListening(true);
    recognizer.start();
  };

  return { isVoiceSupported, isListening, stopListening, handleToggleVoice };
}
