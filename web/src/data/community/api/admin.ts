import type { CommunityMember } from '@/data/community/api/members';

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
  post_anonymous?: boolean;
  author_id?: string | null;
  author_name?: string | null;
  author_username?: string | null;
  reporter_id?: string | null;
  reporter_name?: string | null;
  reporter_username?: string | null;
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
