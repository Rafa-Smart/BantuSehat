// Barrel kompatibilitas: implementasi dipecah per sumber daya di `./api/*`.
// Set ekspor harus tetap sama persis dengan modul lama (dikunci tes).
export { communityJson, communityRequest } from '@/data/community/api/shared';
export {
  clearCachedMemberRole,
  getCommunityMember,
  inferPathRoleHint,
  isPathAllowedForRole,
  readCachedMemberRole,
  resolveRoleLandingPath,
  uploadAvatar,
  writeCachedMemberRole,
  type CommunityMember,
} from '@/data/community/api/members';
export {
  getCommunityPost,
  listCommunityMemberPosts,
  listCommunityPosts,
  listFollowedCommunityPosts,
  listLikedCommunityPosts,
  listSavedCommunityPosts,
  MAX_POST_PHOTOS,
  MAX_POST_VIDEO_BYTES,
  toggleCommunityPostLike,
  toggleCommunityPostSave,
  uploadPostPhotos,
  uploadPostVideo,
  type CommunityMediaItem,
  type CommunityPost,
  type FeedSort,
} from '@/data/community/api/posts';
export {
  buildCommentTree,
  createPostComment,
  listPostComments,
  removeComment,
  reportPostComment,
  toggleCommentLike,
  updateComment,
  type CommentNode,
  type CommentSort,
  type CommunityComment,
} from '@/data/community/api/comments';
export {
  decideDm,
  getDmThread,
  getDmThreadWith,
  listDmMessages,
  waitDmUpdate,
  listDmThreads,
  markDmRead,
  sendDm,
  setDmBlocked,
  startDm,
  type DmMessage,
  type DmThread,
} from '@/data/community/api/dm';
export {
  formatAppointmentStatus,
  formatCountdown,
  getAppointmentTimeState,
  getCommunityAppointment,
  type Appointment,
  type AppointmentTimeState,
  type DoctorSlot,
  type JoinCredentials,
} from '@/data/community/api/doctor';
export {
  type AdminApplication,
  type AdminAuditLog,
  type AdminCommentReport,
  type AdminReport,
  type AdminUsage,
} from '@/data/community/api/admin';
