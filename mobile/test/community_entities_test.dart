import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/domain/entities/notification_entities.dart';

void main() {
  group('CommunityEntities & Ponytail Helpers', () {
    test('buildCommentTree nests child replies under parent comments', () {
      const flat = [
        CommunityCommentEntity(
          id: 'c1',
          body: 'Root 1',
          createdAt: '2026-12-01T10:00:00Z',
        ),
        CommunityCommentEntity(
          id: 'c2',
          parentId: 'c1',
          depth: 1,
          body: 'Reply 1.1',
          createdAt: '2026-12-01T10:05:00Z',
        ),
        CommunityCommentEntity(
          id: 'c3',
          parentId: 'c2',
          depth: 2,
          body: 'Nested Reply 1.1.1',
          createdAt: '2026-12-01T10:06:00Z',
        ),
        CommunityCommentEntity(
          id: 'c4',
          body: 'Root 2',
          createdAt: '2026-12-01T10:10:00Z',
        ),
      ];

      final tree = buildCommentTree(flat);
      expect(tree.length, 2);
      expect(tree[0].comment.id, 'c1');
      expect(tree[0].replies.length, 1);
      expect(tree[0].replies[0].comment.id, 'c2');
      expect(tree[0].replies[0].replies[0].comment.id, 'c3');
      expect(tree[1].comment.id, 'c4');
    });

    test('CommunityPostEntity parses multi-media and falls back to image_url', () {
      final multi = CommunityPostEntity.fromJson({
        'id': 'p1',
        'caption': 'Test multi',
        'anonymous': false,
        'created_at': '2026-12-01T10:00:00Z',
        'media_items': [
          {'url': 'https://img.test/1.jpg', 'type': 'image'},
          {'url': 'https://vid.test/2.mp4', 'type': 'video', 'mime': 'video/mp4'},
        ],
        'author': {'user_id': 'u1', 'display_name': 'dr. Budi', 'role': 'doctor'},
      });
      expect(multi.effectiveMedia.length, 2);
      expect(multi.effectiveMedia[1].isVideo, isTrue);

      final legacy = CommunityPostEntity.fromJson({
        'id': 'p2',
        'caption': 'Legacy photo',
        'anonymous': true,
        'image_url': 'https://img.test/legacy.jpg',
        'created_at': '2026-12-01T10:00:00Z',
        'author': {'display_name': 'Anonim', 'role': 'patient'},
      });
      expect(legacy.effectiveMedia.length, 1);
      expect(legacy.effectiveMedia[0].url, 'https://img.test/legacy.jpg');
    });
  });

  group('InactivityAnalyzer', () {
    test('emits suggestions when features exceed inactivity threshold', () {
      final now = DateTime.utc(2026, 12, 2, 10, 0);
      final suggestions = const InactivityAnalyzer().analyze(
        activity: FeatureActivitySnapshot(
          lastScreeningAt: DateTime.utc(2026, 12, 1, 10, 0),
          lastEarlyDetectionAt: DateTime.utc(2026, 11, 20, 10, 0),
          lastSoapAt: null,
        ),
        prefs: const NotificationPreferencesEntity(
          systemNotificationsEnabled: true,
          inactivityRemindersEnabled: true,
          inactivityThresholdDays: 7,
        ),
        now: now,
      );

      expect(suggestions.map((s) => s.actionRoute), containsAll(['early_detection', 'soap']));
      expect(suggestions.map((s) => s.actionRoute), isNot(contains('screening')));
    });
  });
}
