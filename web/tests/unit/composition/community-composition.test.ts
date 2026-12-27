import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/community';
import * as communityApi from '@/data/community/community-api';
import * as shared from '@/data/community/api/shared';
import * as members from '@/data/community/api/members';
import * as posts from '@/data/community/api/posts';
import * as comments from '@/data/community/api/comments';
import * as dm from '@/data/community/api/dm';
import * as doctor from '@/data/community/api/doctor';
import * as legacyFeedLogic from '@/data/community/community-feed-logic';
import * as feedLogic from '@/domain/community/community-feed-logic';
import * as legacyApplicationView from '@/data/community/doctor-application-view';
import * as applicationView from '@/domain/community/doctor-application-view';
import * as memberRoles from '@/domain/community/member-roles';
import * as appointmentSchedule from '@/domain/community/appointment-schedule';
import * as commentTree from '@/domain/community/comment-tree';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

// Daftar ekspor runtime `web/src/data/community/community-api.ts` pada base 56a4214
// (`git show 56a4214:web/src/data/community/community-api.ts`), sebelum dipecah per sumber daya.
const BASE_COMMUNITY_API_EXPORTS = [
  'MAX_POST_PHOTOS',
  'MAX_POST_VIDEO_BYTES',
  'buildCommentTree',
  'clearCachedMemberRole',
  'communityJson',
  'communityRequest',
  'createPostComment',
  'decideDm',
  'formatAppointmentStatus',
  'formatCountdown',
  'getAppointmentTimeState',
  'getCommunityAppointment',
  'getCommunityMember',
  'getCommunityPost',
  'getDmThread',
  'getDmThreadWith',
  'inferPathRoleHint',
  'isPathAllowedForRole',
  'listCommunityMemberPosts',
  'listCommunityPosts',
  'listDmMessages',
  'waitDmUpdate',
  'listDmThreads',
  'listFollowedCommunityPosts',
  'listLikedCommunityPosts',
  'listPostComments',
  'listSavedCommunityPosts',
  'markDmRead',
  'readCachedMemberRole',
  'removeComment',
  'reportPostComment',
  'resolveRoleLandingPath',
  'sendDm',
  'setDmBlocked',
  'startDm',
  'toggleCommentLike',
  'toggleCommunityPostLike',
  'toggleCommunityPostSave',
  'updateComment',
  'uploadAvatar',
  'uploadPostPhotos',
  'uploadPostVideo',
  'writeCachedMemberRole',
];

const API_SOURCES: readonly ReexportSource[] = [
  [shared, ['communityJson', 'communityRequest']],
  [
    members,
    [
      'clearCachedMemberRole',
      'getCommunityMember',
      'inferPathRoleHint',
      'isPathAllowedForRole',
      'readCachedMemberRole',
      'resolveRoleLandingPath',
      'uploadAvatar',
      'writeCachedMemberRole',
    ],
  ],
  [
    posts,
    [
      'MAX_POST_PHOTOS',
      'MAX_POST_VIDEO_BYTES',
      'getCommunityPost',
      'listCommunityMemberPosts',
      'listCommunityPosts',
      'listFollowedCommunityPosts',
      'listLikedCommunityPosts',
      'listSavedCommunityPosts',
      'toggleCommunityPostLike',
      'toggleCommunityPostSave',
      'uploadPostPhotos',
      'uploadPostVideo',
    ],
  ],
  [
    comments,
    ['buildCommentTree', 'createPostComment', 'listPostComments', 'removeComment', 'reportPostComment', 'toggleCommentLike', 'updateComment'],
  ],
  [dm, ['decideDm', 'getDmThread', 'getDmThreadWith', 'listDmMessages', 'listDmThreads', 'markDmRead', 'sendDm', 'setDmBlocked', 'startDm', 'waitDmUpdate']],
  [doctor, ['formatAppointmentStatus', 'formatCountdown', 'getAppointmentTimeState', 'getCommunityAppointment']],
];

describe('barrel data/community/community-api', () => {
  it('mengekspor set nama yang sama persis dengan modul base', () => {
    expect(Object.keys(communityApi).sort()).toEqual([...BASE_COMMUNITY_API_EXPORTS].sort());
  });

  it('setiap ekspor identik dengan implementasi per sumber daya', () => {
    expectSameExports(communityApi, API_SOURCES);
    expectOnlyExports(communityApi, API_SOURCES);
  });

  it('konstanta media tetap bernilai sama', () => {
    expect(communityApi.MAX_POST_PHOTOS).toBe(5);
    expect(communityApi.MAX_POST_VIDEO_BYTES).toBe(25 * 1024 * 1024);
  });
});

describe('composition komunitas', () => {
  it('meneruskan ekspor barrel community-api yang sama persis', () => {
    expectSameExports(composition, [[communityApi, BASE_COMMUNITY_API_EXPORTS]]);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, [[communityApi, BASE_COMMUNITY_API_EXPORTS]]);
  });
});

describe('logika komunitas murni di domain', () => {
  it('data/community/community-feed-logic me-re-export domain', () => {
    const names = ['DM_PAGE_SIZE', 'hasMoreDmMessages', 'matchesCommunitySearch', 'mergeOlderDmMessages', 'mergeRefreshedDmMessages'];
    expectSameExports(legacyFeedLogic, [[feedLogic, names]]);
    expectOnlyExports(legacyFeedLogic, [[feedLogic, names]]);
    expectOnlyExports(feedLogic, [[feedLogic, names]]);
  });

  it('data/community/doctor-application-view me-re-export domain', () => {
    const names = [
      'REJECTED_NOTE_FALLBACK',
      'SUSPENDED_NOTE_FALLBACK',
      'countApplicationsByStatus',
      'filterDoctorApplications',
      'resolveDoctorApplicationView',
    ];
    expectSameExports(legacyApplicationView, [[applicationView, names]]);
    expectOnlyExports(legacyApplicationView, [[applicationView, names]]);
    expectOnlyExports(applicationView, [[applicationView, names]]);
  });

  it('helper murni community-api diteruskan dari domain dengan identitas sama', () => {
    const roles: ReexportSource = [memberRoles, ['inferPathRoleHint', 'isPathAllowedForRole', 'resolveRoleLandingPath']];
    const schedule: ReexportSource = [appointmentSchedule, ['formatAppointmentStatus', 'formatCountdown', 'getAppointmentTimeState']];
    const tree: ReexportSource = [commentTree, ['buildCommentTree']];
    const domainSources = [roles, schedule, tree];
    expectSameExports(members, [roles]);
    expectSameExports(doctor, [schedule]);
    expectSameExports(comments, [tree]);
    expectSameExports(communityApi, domainSources);
    expectSameExports(composition, domainSources);
    for (const source of domainSources) expectOnlyExports(source[0], [source]);
  });
});
