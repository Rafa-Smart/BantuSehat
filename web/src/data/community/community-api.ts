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
}

export interface CommunityPost {
  id: string;
  caption: string;
  anonymous: boolean;
  image_url?: string;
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
  author: { display_name: string; role?: string };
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
  doctor_slots?: DoctorSlot;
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

/**
 * Strict POV route isolation policy:
 * - admin: only /app/admin, /komunitas, /app/pengaturan
 * - doctor / doctor_applicant: only /app/dokter, /app/konsultasi, /komunitas, /app/pengaturan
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

export function listCommunityPosts(sort: FeedSort = 'new', limit = 20, offset = 0): Promise<CommunityPost[]> {
  const params = new URLSearchParams({ sort, limit: String(limit) });
  if (sort !== 'new' && offset > 0) params.set('offset', String(offset));
  return communityRequest<CommunityPost[]>(`/posts?${params.toString()}`);
}

export function getCommunityPost(postId: string): Promise<CommunityPost> {
  return communityRequest<CommunityPost>(`/posts/${postId}`);
}

export function listSavedCommunityPosts(limit = 20): Promise<CommunityPost[]> {
  return communityRequest<CommunityPost[]>(`/me/saved?limit=${limit}`);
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
