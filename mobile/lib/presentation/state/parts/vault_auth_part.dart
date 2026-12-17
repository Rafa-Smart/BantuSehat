part of '../healty_app_state.dart';

extension HealtyAppStateVaultAuth on HealtyAppState {
  IMultiAccountVault get accountVault => _accountVault;
  MultiAccountRegistry get accountRegistry => _accountRegistry;
  StoredAccountSession? get activeAccount => _activeAccount;
  IAuthRepository? get authRepository => _authRepository;
  bool get canLoadRemoteData => _authRepository is ISessionVaultAuth;
  bool get canLoadScreeningCatalog => canLoadRemoteData;
  bool get highContrastMode => _highContrastMode;
  ClinicalJourney? get activeJourney => _activeJourney;
  String get memberRole => _memberRole;
  bool get isRoleResolved => _roleResolved;
  bool get _wantsDoctor =>
      _doctorIntentUserId != null &&
      _doctorIntentUserId == _activeAccount?.userId;

  /// Peran untuk tampilan: calon dokter (pasien yang memilih dokter) memakai portal dokter.
  String get effectiveRole =>
      resolveEffectiveRole(_memberRole, wantsDoctor: _wantsDoctor);
  bool get isAdminRole => effectiveRole == 'admin';
  bool get isDoctorRole =>
      effectiveRole == 'doctor' || effectiveRole == 'doctor_applicant';
  bool get isPatientRole => !isAdminRole && !isDoctorRole;

  /// Mencatat pilihan peran saat masuk untuk akun aktif; hilang bila akun berganti atau keluar.
  void setDoctorIntent(bool wantsDoctor) {
    _doctorIntentUserId = wantsDoctor ? _activeAccount?.userId : null;
    notifyListeners();
  }

  Future<void> refreshMemberRole() async {
    final userId = _activeAccount?.userId;
    if (!canLoadScreeningCatalog || userId == null) return;
    try {
      final profile = await communityRepository.fetchMeTyped().timeout(
        const Duration(seconds: 12),
      );
      if (_activeAccount?.userId != userId) return;
      final nextRole = profile.role.isNotEmpty ? profile.role : 'patient';
      // Niat dokter hanya berlaku sampai server menetapkan peran selain pasien.
      if (nextRole != 'patient') _doctorIntentUserId = null;
      if (_memberRole != nextRole || !_roleResolved) {
        _memberRole = nextRole;
        _roleResolved = true;
        notifyListeners();
      }
    } catch (_) {
      if (_activeAccount?.userId != userId) return;
      // Keep safe default ('patient') when offline or unauthenticated.
      if (!_roleResolved) {
        _roleResolved = true;
        notifyListeners();
      }
    }
  }

  List<InAppNotificationEntity> get notifications =>
      List.unmodifiable(_notificationSnapshot.items);
  int get unreadNotificationCount =>
      _notificationSnapshot.items.where((n) => !n.read).length;
  NotificationPreferencesEntity get notificationPreferences =>
      _notificationSnapshot.prefs;
  Future<void> loadNotificationCenter() async {
    _notificationSnapshot = await _notificationCenterRepository.load();
    notifyListeners();
  }

  /// Port tombol "Analisis" web: hanya dijalankan saat pengguna memintanya.
  /// Mengembalikan jumlah saran baru yang ditambahkan.
  Future<int> runSmartEngagementAnalysis() async {
    final created = const EngagementAnalyzer().analyze(
      activity: _notificationSnapshot.activity,
      prefs: _notificationSnapshot.prefs,
      existing: _notificationSnapshot.items,
      now: DateTime.now(),
    );
    if (created.isEmpty) return 0;
    // Web mem-push satu per satu ke depan; urutan akhirnya dibalik agar sama.
    _notificationSnapshot = NotificationCenterSnapshot(
      items: [
        ...created.reversed,
        ..._notificationSnapshot.items,
      ].take(notificationFeedLimit).toList(growable: false),
      prefs: _notificationSnapshot.prefs,
      activity: _notificationSnapshot.activity,
    );
    await _notificationCenterRepository.save(_notificationSnapshot);
    notifyListeners();
    return created.length;
  }

  Future<void> markNotificationRead(String id) async {
    final updated = _notificationSnapshot.items
        .map((n) => n.id == id ? n.copyWith(read: true) : n)
        .toList(growable: false);
    _notificationSnapshot = NotificationCenterSnapshot(
      items: updated,
      prefs: _notificationSnapshot.prefs,
      activity: _notificationSnapshot.activity,
    );
    await _notificationCenterRepository.save(_notificationSnapshot);
    notifyListeners();
  }

  Future<void> markAllNotificationsRead() async {
    final updated = _notificationSnapshot.items
        .map((n) => n.copyWith(read: true))
        .toList(growable: false);
    _notificationSnapshot = NotificationCenterSnapshot(
      items: updated,
      prefs: _notificationSnapshot.prefs,
      activity: _notificationSnapshot.activity,
    );
    await _notificationCenterRepository.save(_notificationSnapshot);
    notifyListeners();
  }

  Future<void> updateNotificationPreferences(
    NotificationPreferencesEntity prefs,
  ) async {
    _notificationSnapshot = NotificationCenterSnapshot(
      items: _notificationSnapshot.items,
      prefs: prefs,
      activity: _notificationSnapshot.activity,
    );
    await _notificationCenterRepository.save(_notificationSnapshot);
    notifyListeners();
  }

  /// Port `recordFeatureVisit` web. Dipanggil dengan path web (mis. `/app/pengingat`)
  /// setiap pasien membuka halaman, sehingga aktivitas tercatat sama seperti web.
  /// Hanya berlaku untuk pasien, seperti web (`memberRole !== 'patient'` diabaikan).
  Future<void> recordPatientVisit(String path) async {
    if (!isPatientRole) return;
    final next = recordFeatureVisit(
      _notificationSnapshot.activity,
      path,
      DateTime.now(),
    );
    _notificationSnapshot = NotificationCenterSnapshot(
      items: _notificationSnapshot.items,
      prefs: _notificationSnapshot.prefs,
      activity: next,
    );
    await _notificationCenterRepository.save(_notificationSnapshot);
  }

  void toggleHighContrastMode() {
    _highContrastMode = !_highContrastMode;
    notifyListeners();
  }

  Future<void> _initVaultState() async {
    _accountRegistry = await _accountVault.loadRegistry();
    _activeAccount = _accountRegistry.getActiveAccount();
    unawaited(restoreActiveJourney());
    notifyListeners();
    unawaited(loadNotificationCenter());
    final active = _activeAccount;
    if (active != null) {
      unawaited(_syncServerAccountLabel(active.userId));
      unawaited(refreshMemberRole());
    }
  }

  Future<void> _syncServerAccountLabel(String userId) async {
    final generation = ++_accountLabelSyncGeneration;
    try {
      final serverLabel = await _accountLabelRepository.getAccountLabel();
      if (generation != _accountLabelSyncGeneration ||
          _activeAccount?.userId != userId) {
        return;
      }
      final latestRegistry = await _accountVault.loadRegistry();
      StoredAccountSession? current;
      for (final account in latestRegistry.accounts) {
        if (account.userId == userId) {
          current = account;
          break;
        }
      }
      if (current == null || current.nickname == serverLabel) return;
      await _accountVault.addAccount(
        current.copyWith(nickname: serverLabel),
        setActive: latestRegistry.activeUserId == userId,
      );
      if (generation != _accountLabelSyncGeneration ||
          _activeAccount?.userId != userId) {
        return;
      }
      _accountRegistry = await _accountVault.loadRegistry();
      _activeAccount = _accountRegistry.getActiveAccount();
      unawaited(restoreActiveJourney());
      notifyListeners();
    } catch (_) {
      // Labels are display metadata. Keep the last local value while offline.
    }
  }

  Future<void> syncActiveAuthSession([IAuthRepository? authOverride]) async {
    await _vaultReady;
    final auth = authOverride ?? _authRepository;
    if (auth is ISessionVaultAuth) {
      final session = (auth as ISessionVaultAuth).currentAccountSession;
      if (session != null) {
        if (_accountVault.ownerUserId == null) {
          _accountVault.setOwner(session.userId);
        }
        await addAccountToVault(session, setActive: true);
      }
    }
  }

  Future<void> addGoogleAccount([IAuthRepository? authOverride]) async {
    await _vaultReady;
    final auth = authOverride ?? _authRepository;
    if (auth == null) {
      throw StateError('Layanan autentikasi belum tersedia.');
    }
    final ISessionVaultAuth? sessionAuth = auth is ISessionVaultAuth
        ? auth as ISessionVaultAuth
        : null;
    final previousSession = sessionAuth?.currentAccountSession;
    await auth.signInWithGoogle();
    if (!auth.isSignedIn) return;

    if (sessionAuth == null) {
      throw StateError('Identitas akun Google tidak dapat diverifikasi.');
    }
    final nextSession = sessionAuth.currentAccountSession;
    if (nextSession == null) {
      throw StateError('Sesi akun Google tidak tersedia setelah login.');
    }
    // OAuth cancellation leaves the prior session active. Treat that as no-op
    // and preserve the current patient context.
    if (previousSession?.userId == nextSession.userId) {
      await addAccountToVault(nextSession, setActive: true);
      return;
    }

    try {
      await _accountVault.addAccount(nextSession, setActive: true);
      _accountRegistry = await _accountVault.loadRegistry();
    } catch (error) {
      try {
        if (previousSession != null &&
            previousSession.refreshToken.isNotEmpty) {
          await sessionAuth.activateStoredSession(
            refreshToken: previousSession.refreshToken,
          );
        } else {
          await auth.signOut();
        }
      } catch (_) {
        await auth.signOut();
      }
      rethrow;
    }

    _clearPatientScopedState();
    _activeAccount = nextSession;
    unawaited(restoreActiveJourney());
    unawaited(loadNotificationCenter());
    await restoreLatestChatHistory();
    await loadReminders();
    notifyListeners();
  }

  Future<void> addAccountToVault(
    StoredAccountSession session, {
    bool setActive = true,
  }) async {
    await _vaultReady;
    await _accountVault.addAccount(session, setActive: setActive);
    _accountRegistry = await _accountVault.loadRegistry();
    if (setActive) {
      if (_activeAccount?.userId != session.userId) {
        _memberRole = 'patient';
        _roleResolved = false;
      }
      _activeAccount = session;
      unawaited(restoreActiveJourney());
      unawaited(loadNotificationCenter());
    }
    notifyListeners();
  }

  Future<void> removeAccountFromVault(String userId) async {
    await _vaultReady;
    await _accountVault.removeAccount(userId);
    _accountRegistry = await _accountVault.loadRegistry();
    _activeAccount = _accountRegistry.getActiveAccount();
    unawaited(restoreActiveJourney());
    unawaited(loadNotificationCenter());
    notifyListeners();
  }

  Future<void> setAccountNickname(String userId, String nickname) async {
    await _vaultReady;
    _accountLabelSyncGeneration++;
    final normalized = nickname.trim();
    if (normalized.length > 32) {
      throw ArgumentError('Nama panggilan maksimal 32 karakter.');
    }
    final account = _accountRegistry.accounts.firstWhere(
      (entry) => entry.userId == userId,
      orElse: () => throw ArgumentError('Akun tidak ditemukan di perangkat.'),
    );
    final isActive = userId == _activeAccount?.userId;
    final StoredAccountSession updated;
    if (isActive) {
      final savedLabel = await _accountLabelRepository
          .updateCurrentAccountLabel(normalized);
      final auth = _authRepository;
      final currentSession = auth is ISessionVaultAuth
          ? (auth as ISessionVaultAuth).currentAccountSession
          : null;
      if (currentSession != null && currentSession.userId != userId) {
        throw StateError('Sesi aktif berubah saat label akun disimpan.');
      }
      updated = (currentSession ?? account).copyWith(nickname: savedLabel);
    } else {
      if (account.refreshToken.trim().isEmpty) {
        throw StateError(
          'Akun ini perlu dihubungkan ulang sebelum label disinkronkan.',
        );
      }
      try {
        updated = await _accountLabelRepository.updateStoredAccountLabel(
          account,
          normalized,
        );
      } on AccountLabelUpdateFailure catch (error) {
        await _accountVault.addAccount(
          error.refreshedSession,
          setActive: false,
        );
        _accountRegistry = await _accountVault.loadRegistry();
        rethrow;
      }
      if (updated.userId != userId || updated.refreshToken.isEmpty) {
        throw StateError(
          'Sesi yang diperbarui tidak cocok dengan akun terpilih.',
        );
      }
    }
    await _accountVault.addAccount(updated, setActive: isActive);
    _accountRegistry = await _accountVault.loadRegistry();
    if (isActive) _activeAccount = updated;
    if (isActive) unawaited(restoreActiveJourney());
    notifyListeners();
  }

  Future<void> switchAccount(String targetUserId) async {
    await _vaultReady;
    _accountLabelSyncGeneration++;
    final target = _accountRegistry.accounts.firstWhere(
      (a) => a.userId == targetUserId,
      orElse: () => throw ArgumentError('Akun tidak ditemukan di vault'),
    );

    if (targetUserId == _activeAccount?.userId) return;
    final auth = _authRepository;
    final previousAccount = _activeAccount;
    if (auth is! ISessionVaultAuth) {
      throw StateError(
        'Pergantian akun aman belum tersedia. Silakan masuk ulang.',
      );
    }
    if (target.refreshToken.trim().isEmpty) {
      throw StateError(
        'Sesi akun ini sudah tidak tersimpan. Silakan masuk ulang.',
      );
    }
    final authRepository = auth!;
    final sessionAuth = authRepository as ISessionVaultAuth;

    // Activate and validate the target before touching the current patient's state.
    // A failed/expired refresh token must leave the current account usable.
    await sessionAuth.activateStoredSession(refreshToken: target.refreshToken);
    final activatedSession = sessionAuth.currentAccountSession;
    if (activatedSession == null || activatedSession.userId != target.userId) {
      try {
        if (previousAccount != null &&
            previousAccount.refreshToken.isNotEmpty) {
          await sessionAuth.activateStoredSession(
            refreshToken: previousAccount.refreshToken,
          );
        } else {
          await authRepository.signOut();
        }
      } catch (_) {
        await authRepository.signOut();
      }
      throw StateError(
        'Sesi yang dibuka tidak cocok dengan akun yang dipilih.',
      );
    }
    final updatedSession = activatedSession.copyWith(
      nickname: target.nickname,
      lastActiveAt: DateTime.now(),
    );

    try {
      await _accountVault.addAccount(updatedSession, setActive: true);
      _accountRegistry = await _accountVault.loadRegistry();
    } catch (error) {
      // Keep auth and the account registry aligned if secure persistence fails.
      try {
        if (previousAccount != null &&
            previousAccount.refreshToken.isNotEmpty) {
          await sessionAuth.activateStoredSession(
            refreshToken: previousAccount.refreshToken,
          );
        } else {
          await authRepository.signOut();
        }
      } catch (_) {
        await authRepository.signOut();
      }
      rethrow;
    }

    // Purge patient-scoped memory only after authentication and vault writes succeed.
    _clearPatientScopedState();
    _activeJourney = null;

    _activeAccount = updatedSession;
    unawaited(restoreActiveJourney());
    unawaited(loadNotificationCenter());

    // 4. Reload latest chat for the newly active account
    await restoreLatestChatHistory();
    await loadReminders();
    await syncReminders();
    unawaited(refreshMemberRole());

    notifyListeners();
  }
}
