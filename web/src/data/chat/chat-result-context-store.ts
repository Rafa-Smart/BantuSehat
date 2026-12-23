import { normalizeChatResultSources, type ChatResultContext } from '@/domain/chat/chat-result-context';

// Diserahkan dari halaman hasil ke layar chat lewat sessionStorage (satu tab, sekali pakai).
const STORAGE_KEY = 'healty.chat-result-context.v1';
const MAX_AGE_MS = 15 * 60 * 1000;

export function writeChatResultContext(context: ChatResultContext): void {
  if (typeof window === 'undefined') return;
  const sources = normalizeChatResultSources(context.sources);
  const title = context.title.trim().slice(0, 120);
  if (!sources || !title) {
    window.sessionStorage.removeItem(STORAGE_KEY);
    return;
  }
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ title, sources, createdAt: Date.now() }));
}

export function consumeChatResultContext(): ChatResultContext | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { title?: unknown; sources?: unknown; createdAt?: unknown };
    if (typeof value.title !== 'string' || !value.title.trim()) return null;
    if (typeof value.createdAt !== 'number' || Date.now() - value.createdAt > MAX_AGE_MS) return null;
    const sources = normalizeChatResultSources(value.sources as ChatResultContext['sources']);
    return sources ? { title: value.title, sources } : null;
  } catch {
    return null;
  }
}
