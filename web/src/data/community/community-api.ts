import { CSRF_HEADER } from '@/core/security/csrf';

export type FeedSort = 'new' | 'hot' | 'top';
export type CommentSort = 'best' | 'new';

export interface CommunityMember {
  user_id: string;
  display_name: string;
  bio?: string;
  role: 'patient' | 'doctor_applicant' | 'doctor' | 'admin';
  doctor_status?: string;
  specialty?: string;
  verification_note?: string;
  has_proof?: boolean;
  viewer_is_following?: boolean;
  viewer_is_self?: boolean;
}

export interface CommunityMediaItem {
  url: string;
  type: 'image' | 'video';
  mime?: string;
}

export const MAX_POST_PHOTOS = 5;
export const MAX_POST_VIDEO_BYTES = 25 * 1024 * 1024;

export interface CommunityPost {
  id: string;
  caption: string;
  anonymous: boolean;
  image_url?: string;
  media_items?: CommunityMediaItem[];
  created_at: string;
  likes_count: number;
  comments_count?: number;
  viewer_is_author: boolean;
  viewer_liked?: boolean;
  viewer_saved?: boolean;
  author: Pick<CommunityMember, 'display_name' | 'role' | 'specialty'> & { user_id?: string };
}

export interface CommunityComment {
  id: string;
  post_id?: string;
  parent_id?: string | null;
  depth?: number;
  body: string;
  created_at: string;
  edited_at?: string | null;
  deleted_at?: string | null;
  likes_count?: number;
  viewer_liked?: boolean;
  viewer_is_author?: boolean;
  author: { user_id?: string; display_name: string; role?: string };
}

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

export interface CommentNode extends CommunityComment {
  replies: CommentNode[];
}

export interface DoctorSlot {
  id: string;
  starts_at: string;
  ends_at: string;
}

export interface Appointment {
  id: string;
  status: 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'completed';
  note: string;
  doctor_note?: string;
  doctor_id: string;
  patient_id: string;
  patient_name?: string;
  doctor_name?: string;
  doctor_specialty?: string;
  daily_room_name?: string | null;
  server_now?: string;
  doctor_slots?: DoctorSlot;
}

export interface JoinCredentials {
  room_url: string;
  token: string;
  starts_at?: string;
  expires_at: string;
}

const APPOINTMENT_STATUS_LABELS: Record<Appointment['status'], string> = {
  requested: 'Menunggu konfirmasi',
  confirmed: 'Terkonfirmasi',
  declined: 'Ditolak dokter',
  cancelled: 'Dibatalkan',
  completed: 'Selesai',
};

export function formatAppointmentStatus(status: Appointment['status'] | string): string {
  return APPOINTMENT_STATUS_LABELS[status as Appointment['status']] ?? status;
}

export type AppointmentTimeState = 'upcoming' | 'ready' | 'live' | 'ended';

export function getAppointmentTimeState(
  startsAt?: string,
  endsAt?: string,
  nowMs: number = Date.now(),
): { state: AppointmentTimeState; msUntilOpen: number; msUntilEnd: number } {
  if (!startsAt) return { state: 'upcoming', msUntilOpen: 0, msUntilEnd: 0 };
  const startMs = new Date(startsAt).getTime();
  const endMs = endsAt ? new Date(endsAt).getTime() : startMs + 20 * 60 * 1000;
  const openMs = startMs - 5 * 60 * 1000;
  if (nowMs < openMs) return { state: 'upcoming', msUntilOpen: openMs - nowMs, msUntilEnd: endMs - nowMs };
  if (nowMs < startMs) return { state: 'ready', msUntilOpen: 0, msUntilEnd: endMs - nowMs };
  if (nowMs < endMs) return { state: 'live', msUntilOpen: 0, msUntilEnd: endMs - nowMs };
  return { state: 'ended', msUntilOpen: 0, msUntilEnd: 0 };
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) return `${hours}j ${mins}m ${secs}d`;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface AdminApplication extends CommunityMember {
  license_reference: string;
  verification_note: string;
  has_proof?: boolean;
  updated_at?: string;
}

export interface AdminReport {
  id: string;
  post_id: string;
  reason: string;
  post_caption?: string;
  post_image_url?: string;
  created_at: string;
}

export interface AdminCommentReport {
  id: string;
  comment_id: string;
  post_id?: string | null;
  reason: string;
  comment_body?: string;
  created_at: string;
}

export interface AdminUsage {
  month: string;
  reserved_sessions: number;
  estimated_reserved_participant_minutes: number;
  booking_limit: number;
  remaining_booking_slots: number;
}

export interface AdminAuditLog {
  id: number;
  actor_id: string;
  actor_name?: string;
  action: string;
  target_id: string;
  detail: string;
  created_at: string;
}

export function resolveRoleLandingPath(role?: CommunityMember['role'] | null): string {
  if (role === 'admin') return '/app/admin';
  if (role === 'doctor' || role === 'doctor_applicant') return '/app/dokter';
  return '/app';
}

const ROLE_CACHE_KEY = 'healty_member_role_v1';

export function readCachedMemberRole(): CommunityMember['role'] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ROLE_CACHE_KEY);
    if (raw === 'patient' || raw === 'doctor' || raw === 'doctor_applicant' || raw === 'admin') {
      return raw;
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia.
  }
  return null;
}

export function writeCachedMemberRole(role: CommunityMember['role']): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(ROLE_CACHE_KEY, role);
  } catch {
    // Abaikan jika sessionStorage diblokir.
  }
}

export function clearCachedMemberRole(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(ROLE_CACHE_KEY);
  } catch {
    // Abaikan jika sessionStorage diblokir.
  }
}

export function inferPathRoleHint(path: string): CommunityMember['role'] | null {
  const clean = path.split('?')[0] || '';
  if (clean === '/app/admin' || clean.startsWith('/app/admin/')) return 'admin';
  if (clean === '/app/dokter' || clean.startsWith('/app/dokter/')) return 'doctor';
  return null;
}

/**
 * Strict POV route isolation policy:
 * - admin: only /app/admin, /komunitas, /app/pengaturan
 * - doctor / doctor_applicant: only /app/dokter, /app/chats, /app/konsultasi, /komunitas, /app/pengaturan
 * - patient: all patient routes except /app/admin (may still open /app/dokter?onboarding=1 to apply)
 */
export function isPathAllowedForRole(
  role: CommunityMember['role'] | null | undefined,
  path: string,
): boolean {
  const clean = path.split('?')[0] || '/app';
  if (!role || role === 'patient') {
    return clean !== '/app/admin' && !clean.startsWith('/app/admin/');
  }
  if (role === 'admin') {
    return (
      clean === '/app/admin' ||
      clean.startsWith('/app/admin/') ||
      clean === '/komunitas' ||
      clean.startsWith('/komunitas/') ||
      clean === '/app/pengaturan' ||
      clean.startsWith('/app/pengaturan/')
    );
  }
  // doctor or doctor_applicant
  return (
    clean === '/app/dokter' ||
    clean.startsWith('/app/dokter/') ||
    clean === '/app/chats' ||
    clean.startsWith('/app/chats/') ||
    clean === '/app/konsultasi' ||
    clean.startsWith('/app/konsultasi/') ||
    clean === '/komunitas' ||
    clean.startsWith('/komunitas/') ||
    clean === '/app/pengaturan' ||
    clean.startsWith('/app/pengaturan/')
  );
}

const base = '/api/healty/community';

export async function communityRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${base}${path}`, {
    cache: 'no-store',
    ...init,
    headers: {
      [CSRF_HEADER]: '1',
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(body.detail || 'Layanan komunitas belum tersedia. Coba lagi nanti.');
  }
  return response.json() as Promise<T>;
}

export function communityJson(method: string, body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}

export function listCommunityPosts(sort: FeedSort = 'new', limit = 20, offset = 0, search = ''): Promise<CommunityPost[]> {
  const params = new URLSearchParams({ sort, limit: String(limit) });
  if (search.trim()) params.set('q', search.trim());
  if (sort !== 'new' && offset > 0) params.set('offset', String(offset));
  return communityRequest<CommunityPost[]>(`/posts?${params.toString()}`);
}

export function getCommunityPost(postId: string): Promise<CommunityPost> {
  return communityRequest<CommunityPost>(`/posts/${postId}`);
}

export function getCommunityAppointment(appointmentId: string): Promise<Appointment> {
  return communityRequest<Appointment>(`/appointments/${appointmentId}`);
}

export function listSavedCommunityPosts(limit = 20): Promise<CommunityPost[]> {
  return communityRequest<CommunityPost[]>(`/me/saved?limit=${limit}`);
}

export function listLikedCommunityPosts(limit = 20): Promise<CommunityPost[]> {
  return communityRequest<CommunityPost[]>(`/me/liked?limit=${limit}`);
}

export function listFollowedCommunityPosts(limit = 20): Promise<CommunityPost[]> {
  return communityRequest<CommunityPost[]>(`/me/following/posts?limit=${limit}`);
}

export function getCommunityMember(memberId: string): Promise<CommunityMember> {
  return communityRequest<CommunityMember>(`/members/${encodeURIComponent(memberId)}`);
}

export function listCommunityMemberPosts(memberId: string, before?: string): Promise<CommunityPost[]> {
  const params = new URLSearchParams({ limit: '20' });
  if (before) params.set('before', before);
  return communityRequest<CommunityPost[]>(`/members/${encodeURIComponent(memberId)}/posts?${params}`);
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

export function toggleCommunityPostLike(postId: string, nextLiked: boolean): Promise<{ liked: boolean }> {
  return communityRequest<{ liked: boolean }>(`/posts/${postId}/like`, {
    method: nextLiked ? 'PUT' : 'DELETE',
  });
}

export function toggleCommunityPostSave(postId: string, nextSaved: boolean): Promise<{ saved: boolean }> {
  return communityRequest<{ saved: boolean }>(`/posts/${postId}/save`, {
    method: nextSaved ? 'PUT' : 'DELETE',
  });
}

export function listPostComments(postId: string, sort: CommentSort = 'best'): Promise<CommunityComment[]> {
  return communityRequest<CommunityComment[]>(`/posts/${postId}/comments?sort=${sort}`);
}

export function createPostComment(
  postId: string,
  body: string,
  parentId?: string | null,
): Promise<CommunityComment> {
  return communityRequest<CommunityComment>(
    `/posts/${postId}/comments`,
    communityJson('POST', parentId ? { body, parent_id: parentId } : { body }),
  );
}

export function updateComment(commentId: string, body: string): Promise<CommunityComment> {
  return communityRequest<CommunityComment>(`/comments/${commentId}`, communityJson('PATCH', { body }));
}

export function removeComment(commentId: string): Promise<{ deleted: boolean }> {
  return communityRequest<{ deleted: boolean }>(`/comments/${commentId}`, { method: 'DELETE' });
}

export function toggleCommentLike(commentId: string, nextLiked: boolean): Promise<{ liked: boolean }> {
  return communityRequest<{ liked: boolean }>(`/comments/${commentId}/like`, {
    method: nextLiked ? 'PUT' : 'DELETE',
  });
}

export function reportPostComment(commentId: string, reason: string): Promise<{ reported: boolean }> {
  return communityRequest<{ reported: boolean }>(
    `/comments/${commentId}/report`,
    communityJson('POST', { reason }),
  );
}

/**
 * Pure helper to build a nested comment tree from a flat list returned by the API.
 */
export function buildCommentTree(flat: readonly CommunityComment[]): CommentNode[] {
  const byId = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];
  for (const item of flat) {
    byId.set(item.id, { ...item, replies: [] });
  }
  for (const item of flat) {
    const node = byId.get(item.id)!;
    const parent = item.parent_id ? byId.get(item.parent_id) : undefined;
    if (parent) {
      parent.replies.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export async function uploadPostPhotos(postId: string, photos: File[]): Promise<void> {
  for (const photo of photos) {
    const form = new FormData();
    form.append('photo', photo);
    await communityRequest(`/posts/${postId}/photo`, { method: 'POST', body: form });
  }
}

/** Video goes straight to Supabase Storage via a short-lived signed URL (bypasses the 11 MB proxy limit). */
export async function uploadPostVideo(postId: string, video: File): Promise<void> {
  if (video.size > MAX_POST_VIDEO_BYTES) throw new Error('Video maksimal 25 MB.');
  const signed = await communityRequest<{ signed_url: string; path: string; content_type: string }>(
    `/posts/${postId}/media/upload-url`,
    communityJson('POST', { content_type: video.type, size_bytes: video.size }),
  );
  const form = new FormData();
  form.append('cacheControl', '3600');
  form.append('', video);
  const put = await fetch(signed.signed_url, { method: 'PUT', body: form });
  if (!put.ok) throw new Error('Video gagal diunggah ke penyimpanan.');
  await communityRequest(
    `/posts/${postId}/media/confirm`,
    communityJson('POST', { path: signed.path, content_type: video.type }),
  );
}
