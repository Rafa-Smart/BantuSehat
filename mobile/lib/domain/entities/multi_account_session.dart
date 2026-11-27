const int maxVaultAccounts = 5;

class StoredAccountSession {
  final String userId;
  final String email;
  final String displayName;
  final String nickname;
  final String? avatarUrl;
  final String provider;
  final String refreshToken;
  final DateTime lastActiveAt;

  const StoredAccountSession({
    required this.userId,
    required this.email,
    required this.displayName,
    this.nickname = '',
    this.avatarUrl,
    this.provider = 'google',
    required this.refreshToken,
    required this.lastActiveAt,
  });

  Map<String, dynamic> toJson() => {
        'userId': userId,
        'email': email,
        'displayName': displayName,
        'nickname': nickname,
        'avatarUrl': avatarUrl,
        'provider': provider,
        'refreshToken': refreshToken,
        'lastActiveAt': lastActiveAt.toUtc().toIso8601String(),
      };

  factory StoredAccountSession.fromJson(Map<String, dynamic> json) {
    return StoredAccountSession(
      userId: json['userId'] as String? ?? '',
      email: json['email'] as String? ?? '',
      displayName: json['displayName'] as String? ?? '',
      nickname: json['nickname'] as String? ?? '',
      avatarUrl: json['avatarUrl'] as String?,
      provider: json['provider'] as String? ?? 'google',
      refreshToken: json['refreshToken'] as String? ?? '',
      lastActiveAt: json['lastActiveAt'] != null
          ? DateTime.tryParse(json['lastActiveAt'] as String) ?? DateTime.now()
          : DateTime.now(),
    );
  }

  StoredAccountSession copyWith({
    String? userId,
    String? email,
    String? displayName,
    String? nickname,
    String? avatarUrl,
    String? provider,
    String? refreshToken,
    DateTime? lastActiveAt,
  }) {
    return StoredAccountSession(
      userId: userId ?? this.userId,
      email: email ?? this.email,
      displayName: displayName ?? this.displayName,
      nickname: nickname ?? this.nickname,
      avatarUrl: avatarUrl ?? this.avatarUrl,
      provider: provider ?? this.provider,
      refreshToken: refreshToken ?? this.refreshToken,
      lastActiveAt: lastActiveAt ?? this.lastActiveAt,
    );
  }
}

class MultiAccountRegistry {
  final String activeUserId;
  final List<StoredAccountSession> accounts;

  const MultiAccountRegistry({
    required this.activeUserId,
    required this.accounts,
  });

  factory MultiAccountRegistry.empty() {
    return const MultiAccountRegistry(activeUserId: '', accounts: []);
  }

  StoredAccountSession? getActiveAccount() {
    if (activeUserId.isEmpty) return null;
    try {
      return accounts.firstWhere((a) => a.userId == activeUserId);
    } catch (_) {
      return accounts.isNotEmpty ? accounts.first : null;
    }
  }

  MultiAccountRegistry upsertAccount(
    StoredAccountSession session, {
    bool setActive = true,
  }) {
    final existingIndex = accounts.indexWhere((a) => a.userId == session.userId);
    final updatedList = List<StoredAccountSession>.from(accounts);

    final effectiveSession = session.copyWith(
      lastActiveAt: session.lastActiveAt,
    );

    if (existingIndex >= 0) {
      updatedList[existingIndex] = effectiveSession;
    } else {
      updatedList.add(effectiveSession);
    }

    // Sort descending by lastActiveAt
    updatedList.sort((a, b) => b.lastActiveAt.compareTo(a.lastActiveAt));

    // Enforce maxVaultAccounts
    final cappedList = updatedList.length > maxVaultAccounts
        ? updatedList.sublist(0, maxVaultAccounts)
        : updatedList;

    return MultiAccountRegistry(
      activeUserId: setActive ? session.userId : (activeUserId.isNotEmpty ? activeUserId : session.userId),
      accounts: List.unmodifiable(cappedList),
    );
  }

  MultiAccountRegistry removeAccount(String userId) {
    final filtered = accounts.where((a) => a.userId != userId).toList();
    var nextActiveId = activeUserId;

    if (activeUserId == userId) {
      nextActiveId = filtered.isNotEmpty ? filtered.first.userId : '';
    }

    return MultiAccountRegistry(
      activeUserId: nextActiveId,
      accounts: List.unmodifiable(filtered),
    );
  }

  Map<String, dynamic> toJson() => {
        'activeUserId': activeUserId,
        'accounts': accounts.map((a) => a.toJson()).toList(),
      };

  factory MultiAccountRegistry.fromJson(Map<String, dynamic> json) {
    final activeId = json['activeUserId'] as String? ?? '';
    final rawAccounts = json['accounts'] as List<dynamic>? ?? [];
    final accountsList = rawAccounts
        .whereType<Map<String, dynamic>>()
        .map((m) => StoredAccountSession.fromJson(m))
        .toList();

    return MultiAccountRegistry(
      activeUserId: activeId,
      accounts: List.unmodifiable(accountsList),
    );
  }
}
