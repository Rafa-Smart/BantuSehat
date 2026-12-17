// Entitas notifikasi in-app, preferensi, aktivitas fitur, dan analisis engagement.
// Pure Dart. Sumber kebenaran aturan: web/src/data/notifications/notification-center-store.ts
// (TRACKABLE_FEATURES, DEFAULT_PREFS, recordFeatureVisit, runSmartEngagementAnalysis).

/// Batas jumlah item di feed, sama dengan web (`items.slice(0, 40)`).
const int notificationFeedLimit = 40;

abstract final class NotificationChannel {
  static const system = 'system';
  static const telegram = 'telegram';
}

abstract final class NotificationCategory {
  static const medication = 'medication';
  static const community = 'community';
  static const engagement = 'engagement';
}

class InAppNotificationEntity {
  final String id;
  final String channel;
  final String category;
  final String title;
  final String message;

  /// Path tujuan, memakai path web yang sama (mis. `/app/komunitas`).
  final String? href;
  final DateTime createdAt;
  final bool read;

  const InAppNotificationEntity({
    required this.id,
    required this.channel,
    required this.category,
    required this.title,
    required this.message,
    this.href,
    required this.createdAt,
    this.read = false,
  });

  InAppNotificationEntity copyWith({bool? read}) => InAppNotificationEntity(
    id: id,
    channel: channel,
    category: category,
    title: title,
    message: message,
    href: href,
    createdAt: createdAt,
    read: read ?? this.read,
  );

  Map<String, dynamic> toJson() => {
    'id': id,
    'channel': channel,
    'category': category,
    'title': title,
    'message': message,
    if (href != null) 'href': href,
    'createdAt': createdAt.toUtc().toIso8601String(),
    'read': read,
  };

  /// Mengembalikan null untuk data lama (format sebelum sinkronisasi web),
  /// supaya item usang tidak ikut tampil.
  static InAppNotificationEntity? tryFromJson(Map<String, dynamic> json) {
    final channel = json['channel'];
    final category = json['category'];
    if (channel is! String || category is! String) return null;
    return InAppNotificationEntity(
      id: json['id']?.toString() ?? '',
      channel: channel,
      category: category,
      title: json['title']?.toString() ?? 'Notifikasi',
      message: json['message']?.toString() ?? '',
      href: json['href']?.toString(),
      createdAt:
          DateTime.tryParse(json['createdAt']?.toString() ?? '')?.toUtc() ??
          DateTime.now().toUtc(),
      read: json['read'] == true,
    );
  }
}

/// Preferensi per kategori untuk satu channel (app atau telegram).
class ChannelCategoryPrefs {
  final bool medication;
  final bool community;
  final bool engagement;

  const ChannelCategoryPrefs({
    this.medication = true,
    this.community = true,
    this.engagement = true,
  });

  ChannelCategoryPrefs copyWith({
    bool? medication,
    bool? community,
    bool? engagement,
  }) => ChannelCategoryPrefs(
    medication: medication ?? this.medication,
    community: community ?? this.community,
    engagement: engagement ?? this.engagement,
  );

  Map<String, dynamic> toJson() => {
    'medication': medication,
    'community': community,
    'engagement': engagement,
  };

  factory ChannelCategoryPrefs.fromJson(
    Object? json, {
    required ChannelCategoryPrefs fallback,
  }) {
    if (json is! Map) return fallback;
    return ChannelCategoryPrefs(
      medication: json['medication'] as bool? ?? fallback.medication,
      community: json['community'] as bool? ?? fallback.community,
      engagement: json['engagement'] as bool? ?? fallback.engagement,
    );
  }
}

/// Preferensi feed notifikasi di dalam aplikasi. Pengiriman pengingat diatur di server
/// (kanal Web Push dan Telegram), bukan di sini.
class NotificationPreferencesEntity {
  final ChannelCategoryPrefs app;

  /// Default identik dengan web `DEFAULT_PREFS`.
  const NotificationPreferencesEntity({
    this.app = const ChannelCategoryPrefs(),
  });

  NotificationPreferencesEntity copyWith({ChannelCategoryPrefs? app}) =>
      NotificationPreferencesEntity(app: app ?? this.app);

  Map<String, dynamic> toJson() => {'app': app.toJson()};

  factory NotificationPreferencesEntity.fromJson(Map<String, dynamic> json) {
    const defaults = NotificationPreferencesEntity();
    return NotificationPreferencesEntity(
      app: ChannelCategoryPrefs.fromJson(json['app'], fallback: defaults.app),
    );
  }
}

class TrackableFeature {
  final String key;
  final String path;
  final String label;
  final String hint;

  const TrackableFeature({
    required this.key,
    required this.path,
    required this.label,
    required this.hint,
  });
}

/// Daftar fitur yang dilacak, identik dengan web `TRACKABLE_FEATURES`.
const List<TrackableFeature> trackableFeatures = [
  TrackableFeature(
    key: 'skrining',
    path: '/app/skrining',
    label: 'Skrining Gejala',
    hint: 'Cek risiko gejala awal & pemeriksaan mandiri sebelum ke dokter.',
  ),
  TrackableFeature(
    key: 'chat',
    path: '/app/chat',
    label: 'Chat AI Klinis',
    hint: 'Tanya keluhan kesehatan & dapatkan panduan pertolongan pertama berbasis Kemenkes.',
  ),
  TrackableFeature(
    key: 'pindai',
    path: '/app/pindai',
    label: 'Pindai Lab, Kulit & Luka',
    hint: 'Unggah hasil lab, foto kulit, atau luka untuk analisis awal.',
  ),
  TrackableFeature(
    key: 'radar',
    path: '/app/radar',
    label: 'Radar Faskes & Direktori Obat',
    hint: 'Cari apotek, RS terdekat, serta katalog obat BPOM & OpenFDA.',
  ),
  TrackableFeature(
    key: 'catatan',
    path: '/app/catatan',
    label: 'Catatan SOAP & Rujukan',
    hint: 'Lihat riwayat ringkasan klinis terstruktur untuk konsultasi dokter.',
  ),
  TrackableFeature(
    key: 'komunitas',
    path: '/app/komunitas',
    label: 'Komunitas Kesehatan',
    hint: 'Ikuti diskusi, tips pemulihan, dan tanya jawab bersama komunitas.',
  ),
  TrackableFeature(
    key: 'pengingat',
    path: '/app/pengingat',
    label: 'Pengingat Obat & Luka',
    hint: 'Atur jadwal minum obat dan perawatan luka agar tidak terlewat.',
  ),
];

/// Aktivitas pemakaian, identik dengan web `FeatureActivityState`.
class FeatureActivityState {
  final DateTime? lastAppOpenAt;
  final DateTime? previousAppOpenAt;
  final Map<String, DateTime> visitedFeatures;

  const FeatureActivityState({
    this.lastAppOpenAt,
    this.previousAppOpenAt,
    this.visitedFeatures = const {},
  });

  Map<String, dynamic> toJson() => {
    'lastAppOpenAt': lastAppOpenAt?.toUtc().toIso8601String(),
    'previousAppOpenAt': previousAppOpenAt?.toUtc().toIso8601String(),
    'visitedFeatures': {
      for (final e in visitedFeatures.entries)
        e.key: e.value.toUtc().toIso8601String(),
    },
  };

  factory FeatureActivityState.fromJson(Map<String, dynamic> json) {
    DateTime? parse(Object? v) =>
        v is String ? DateTime.tryParse(v)?.toUtc() : null;
    final visited = <String, DateTime>{};
    final raw = json['visitedFeatures'];
    if (raw is Map) {
      for (final e in raw.entries) {
        final parsed = parse(e.value);
        if (parsed != null) visited[e.key.toString()] = parsed;
      }
    }
    return FeatureActivityState(
      lastAppOpenAt: parse(json['lastAppOpenAt']),
      previousAppOpenAt: parse(json['previousAppOpenAt']),
      visitedFeatures: visited,
    );
  }
}

/// Port `recordFeatureVisit` dari web. Mengembalikan state baru.
FeatureActivityState recordFeatureVisit(
  FeatureActivityState current,
  String path,
  DateTime now,
) {
  final utcNow = now.toUtc();
  TrackableFeature? matched;
  for (final feature in trackableFeatures) {
    if (path == feature.path || path.startsWith('${feature.path}/')) {
      matched = feature;
      break;
    }
  }
  final last = current.lastAppOpenAt;
  final shouldRotatePrevious =
      last == null || utcNow.difference(last).inMilliseconds > 30 * 60 * 1000;
  return FeatureActivityState(
    lastAppOpenAt: utcNow,
    previousAppOpenAt: shouldRotatePrevious
        ? (last ?? utcNow)
        : current.previousAppOpenAt,
    visitedFeatures: matched == null
        ? current.visitedFeatures
        : {...current.visitedFeatures, matched.key: utcNow},
  );
}

/// Port `runSmartEngagementAnalysis` dari web (tanpa efek samping).
/// Mengembalikan item baru dalam urutan push web (yang terakhir di-push tampil paling atas).
class EngagementAnalyzer {
  const EngagementAnalyzer();

  List<InAppNotificationEntity> analyze({
    required FeatureActivityState activity,
    required NotificationPreferencesEntity prefs,
    required List<InAppNotificationEntity> existing,
    required DateTime now,
  }) {
    if (!prefs.app.engagement) return const [];
    final utcNow = now.toUtc();
    final created = <InAppNotificationEntity>[];
    final stamp = utcNow.microsecondsSinceEpoch;

    InAppNotificationEntity build(
      int i,
      String title,
      String message,
      String href,
    ) => InAppNotificationEntity(
      id: 'system-engagement-$stamp-$i',
      channel: NotificationChannel.system,
      category: NotificationCategory.engagement,
      title: title,
      message: message,
      href: href,
      createdAt: utcNow,
    );

    final previous = activity.previousAppOpenAt;
    if (previous != null) {
      final diffDays =
          utcNow.difference(previous).inMilliseconds ~/ (1000 * 60 * 60 * 24);
      final hasUnreadInactivity = existing.any(
        (n) =>
            !n.read &&
            n.category == NotificationCategory.engagement &&
            n.title.contains('hari belum buka'),
      );
      if (diffDays >= 2 && !hasUnreadInactivity) {
        created.add(
          build(
            created.length,
            'Wah, kamu sudah $diffDays hari belum buka BantuSehat nih!',
            'Yuk luangkan 1 menit untuk cek jadwal pengingat obat dan pantau kondisi kesehatanmu hari ini.',
            '/app/pengingat',
          ),
        );
      }
    }

    TrackableFeature? target;
    for (final feature in trackableFeatures) {
      if (!activity.visitedFeatures.containsKey(feature.key)) {
        target = feature;
        break;
      }
    }
    if (target != null) {
      final alreadyPrompted = existing.any(
        (n) =>
            !n.read &&
            n.category == NotificationCategory.engagement &&
            n.href == target!.path,
      );
      if (!alreadyPrompted) {
        created.add(
          build(
            created.length,
            'Kamu belum pernah buka fitur ${target.label}',
            target.hint,
            target.path,
          ),
        );
      }
    }
    return created;
  }
}
