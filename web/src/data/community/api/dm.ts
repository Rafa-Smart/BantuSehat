import { communityJson, communityRequest } from '@/data/community/api/shared';
import type { CommunityMember } from '@/data/community/api/members';

export interface DmThread {
  id: string;
  peer: CommunityMember;
  status: 'pending' | 'active' | 'declined';
  requested_by_me: boolean;
  last_message_at: string | null;
  last_message_preview: string;
  last_message_sender_id: string | null;
  unread_count: number;
  blocked_by_me: boolean;
  blocked_by_peer: boolean;
}

export interface DmMessage {
  id: string;
  thread_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export function listDmThreads(offset = 0): Promise<DmThread[]> {
  return communityRequest<DmThread[]>(`/dm/threads?limit=50&offset=${offset}`);
}

export function getDmThread(threadId: string): Promise<DmThread> {
  return communityRequest<DmThread>(`/dm/threads/${encodeURIComponent(threadId)}`);
}

export function getDmThreadWith(memberId: string): Promise<{ thread: DmThread | null }> {
  return communityRequest<{ thread: DmThread | null }>(`/dm/with/${encodeURIComponent(memberId)}`);
}

export function listDmMessages(threadId: string, before?: string): Promise<DmMessage[]> {
  const params = new URLSearchParams({ limit: '50' });
  if (before) params.set('before', before);
  return communityRequest<DmMessage[]>(`/dm/threads/${encodeURIComponent(threadId)}/messages?${params}`);
}

export interface DmWaitResult {
  changed: boolean;
  messages: DmMessage[];
  thread: DmThread;
}

/** Long-poll: server menahan permintaan hingga ~8 dtk dan membalas segera saat ada pesan baru/status baca berubah. */
export function waitDmUpdate(threadId: string, after: string | null, ownUnread: number, signal?: AbortSignal): Promise<DmWaitResult> {
  const params = new URLSearchParams({ own_unread: String(ownUnread) });
  if (after) params.set('after', after);
  return communityRequest<DmWaitResult>(`/dm/threads/${encodeURIComponent(threadId)}/wait?${params}`, { signal });
}

export function startDm(memberId: string, body: string, nonce: string): Promise<DmThread> {
  return communityRequest<DmThread>('/dm/start', communityJson('POST', { member_id: memberId, body, client_nonce: nonce }));
}

export function sendDm(threadId: string, body: string, nonce: string): Promise<DmMessage> {
  return communityRequest<DmMessage>(`/dm/threads/${encodeURIComponent(threadId)}/messages`, communityJson('POST', { body, client_nonce: nonce }));
}

export function decideDm(threadId: string, accept: boolean): Promise<DmThread> {
  return communityRequest<DmThread>(`/dm/threads/${encodeURIComponent(threadId)}/decision`, communityJson('POST', { accept }));
}

export function markDmRead(threadId: string): Promise<{ read: boolean }> {
  return communityRequest<{ read: boolean }>(`/dm/threads/${encodeURIComponent(threadId)}/read`, { method: 'POST' });
}

export function setDmBlocked(memberId: string, blocked: boolean): Promise<{ blocked: boolean }> {
  return communityRequest<{ blocked: boolean }>(`/dm/blocks/${encodeURIComponent(memberId)}`, { method: blocked ? 'PUT' : 'DELETE' });
}
