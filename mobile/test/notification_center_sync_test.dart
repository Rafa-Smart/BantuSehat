import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/notification_entities.dart';

// Menguji port aturan web (notification-center-store.ts) di domain Flutter.
void main() {
  final t0 = DateTime.utc(2026, 12, 1, 10, 0);

  group('recordFeatureVisit (sinkron web recordFeatureVisit)', () {
    test('mencatat fitur yang cocok dengan path dan subpath', () {
      final s = recordFeatureVisit(
        const FeatureActivityState(),
        '/app/komunitas/post-1',
        t0,
      );
      expect(s.visitedFeatures.keys, ['komunitas']);
      expect(s.visitedFeatures['komunitas'], t0);
      expect(s.lastAppOpenAt, t0);
    });

    test(
      'path yang hanya berawalan sama tidak dianggap fitur (/app/chatbot)',
      () {
        final s = recordFeatureVisit(
          const FeatureActivityState(),
          '/app/chatbot',
          t0,
        );
        expect(s.visitedFeatures, isEmpty);
      },
    );

    test(
      'halaman non-fitur (mis. beranda) tetap memperbarui lastAppOpenAt',
      () {
        final s = recordFeatureVisit(const FeatureActivityState(), '/app', t0);
        expect(s.visitedFeatures, isEmpty);
        expect(s.lastAppOpenAt, t0);
      },
    );

    test(
      'previousAppOpenAt dirotasi hanya setelah jeda lebih dari 30 menit',
      () {
        final first = recordFeatureVisit(
          const FeatureActivityState(),
          '/app',
          t0,
        );
        expect(first.previousAppOpenAt, t0);

        final soon = t0.add(const Duration(minutes: 5));
        final within = recordFeatureVisit(first, '/app/chat', soon);
        expect(within.previousAppOpenAt, t0, reason: 'masih satu sesi');

        final later = t0.add(const Duration(hours: 2));
        final rotated = recordFeatureVisit(within, '/app', later);
        expect(rotated.previousAppOpenAt, soon);
        expect(rotated.lastAppOpenAt, later);
      },
    );
  });

  group('EngagementAnalyzer (sinkron web runSmartEngagementAnalysis)', () {
    const analyzer = EngagementAnalyzer();
    const defaults = NotificationPreferencesEntity();

    test('nonaktif bila preferensi engagement dimatikan', () {
      final out = analyzer.analyze(
        activity: const FeatureActivityState(),
        prefs: const NotificationPreferencesEntity(
          app: ChannelCategoryPrefs(engagement: false),
        ),
        existing: const [],
        now: t0,
      );
      expect(out, isEmpty);
    });

    test('nudge "belum buka fitur" mengikuti urutan trackableFeatures (skrining dulu)', () {
      final out = analyzer.analyze(
        activity: const FeatureActivityState(),
        prefs: defaults,
        existing: const [],
        now: t0,
      );
      expect(out.length, 1);
      expect(out.first.title, 'Kamu belum pernah buka fitur Skrining Gejala');
      expect(out.first.href, '/app/skrining');
      expect(out.first.channel, NotificationChannel.system);
      expect(out.first.category, NotificationCategory.engagement);
    });

    test('nudge "belum buka" dilewati bila sudah ada yang belum dibaca untuk href sama', () {
      final existing = [
        InAppNotificationEntity(
          id: 'old',
          channel: NotificationChannel.system,
          category: NotificationCategory.engagement,
          title: 'Kamu belum pernah buka fitur Skrining Gejala',
          message: '',
          href: '/app/skrining',
          createdAt: t0,
        ),
      ];
      final out = analyzer.analyze(
        activity: const FeatureActivityState(),
        prefs: defaults,
        existing: existing,
        now: t0,
      );
      expect(out, isEmpty);
    });

    test('nudge "sudah N hari belum buka" muncul saat jeda >= 2 hari', () {
      final activity = FeatureActivityState(
        lastAppOpenAt: t0,
        previousAppOpenAt: t0.subtract(const Duration(days: 3)),
        visitedFeatures: {for (final f in trackableFeatures) f.key: t0},
      );
      final out = analyzer.analyze(
        activity: activity,
        prefs: defaults,
        existing: const [],
        now: t0,
      );
      expect(out.length, 1);
      expect(
        out.first.title,
        'Wah, kamu sudah 3 hari belum buka BantuSehat nih!',
      );
      expect(out.first.href, '/app/pengingat');
    });

    test('tidak ada nudge inaktivitas bila jeda kurang dari 2 hari', () {
      final activity = FeatureActivityState(
        previousAppOpenAt: t0.subtract(const Duration(days: 1)),
        visitedFeatures: {for (final f in trackableFeatures) f.key: t0},
      );
      final out = analyzer.analyze(
        activity: activity,
        prefs: defaults,
        existing: const [],
        now: t0,
      );
      expect(out, isEmpty);
    });

    test('urutan keluaran: inaktivitas lalu fitur belum dibuka (caller membalik agar sama dengan web)', () {
      final activity = FeatureActivityState(
        previousAppOpenAt: t0.subtract(const Duration(days: 5)),
      );
      final out = analyzer.analyze(
        activity: activity,
        prefs: defaults,
        existing: const [],
        now: t0,
      );
      expect(out.length, 2);
      expect(out[0].href, '/app/pengingat');
      expect(out[1].href, '/app/skrining');
    });
  });

  group('Entitas & preferensi', () {
    test('default preferensi feed identik dengan web (hanya kanal app)', () {
      const p = NotificationPreferencesEntity();
      expect(p.app.medication, isTrue);
      expect(p.app.community, isTrue);
      expect(p.app.engagement, isTrue);
      expect(p.toJson().containsKey('telegram'), isFalse);
    });

    test('round trip JSON mempertahankan href dan channel', () {
      final item = InAppNotificationEntity(
        id: 'x',
        channel: NotificationChannel.system,
        category: NotificationCategory.engagement,
        title: 'Judul',
        message: 'Pesan',
        href: '/app/komunitas',
        createdAt: t0,
      );
      final back = InAppNotificationEntity.tryFromJson(item.toJson());
      expect(back, isNotNull);
      expect(back!.href, '/app/komunitas');
      expect(back.channel, NotificationChannel.system);
      expect(back.read, isFalse);
    });

    test('data lama tanpa channel dibuang (tidak tampil)', () {
      final legacy = InAppNotificationEntity.tryFromJson({
        'id': 'legacy',
        'category': 'inactivity',
        'title': 'Lama',
        'message': '',
      });
      expect(legacy, isNull);
    });

    test('prefs yang tersimpan diparse kembali', () {
      final p = NotificationPreferencesEntity.fromJson(
        const NotificationPreferencesEntity(
          app: ChannelCategoryPrefs(engagement: false),
        ).toJson(),
      );
      expect(p.app.engagement, isFalse);
      expect(p.app.medication, isTrue);
    });
  });
}
