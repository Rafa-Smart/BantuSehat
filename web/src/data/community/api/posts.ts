import { communityJson, communityRequest } from '@/data/community/api/shared';
import type { CommunityMember } from '@/data/community/api/members';

export type FeedSort = 'new' | 'hot' | 'top';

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
  author: Pick<CommunityMember, 'display_name' | 'role' | 'specialty' | 'avatar_url'> & { user_id?: string };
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

export function listSavedCommunityPosts(limit = 20): Promise<CommunityPost[]> {
  return communityRequest<CommunityPost[]>(`/me/saved?limit=${limit}`);
}

export function listLikedCommunityPosts(limit = 20): Promise<CommunityPost[]> {
  return communityRequest<CommunityPost[]>(`/me/liked?limit=${limit}`);
}

export function listFollowedCommunityPosts(limit = 20): Promise<CommunityPost[]> {
  return communityRequest<CommunityPost[]>(`/me/following/posts?limit=${limit}`);
}

export function listCommunityMemberPosts(memberId: string, before?: string): Promise<CommunityPost[]> {
  const params = new URLSearchParams({ limit: '20' });
  if (before) params.set('before', before);
  return communityRequest<CommunityPost[]>(`/members/${encodeURIComponent(memberId)}/posts?${params}`);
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
