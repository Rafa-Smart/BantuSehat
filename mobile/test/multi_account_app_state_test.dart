import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/material.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/domain/entities/multi_account_session.dart';
import 'package:healty_mobile/domain/errors/account_label_update_failure.dart';
import 'package:healty_mobile/domain/repositories/i_auth_repository.dart';
import 'package:healty_mobile/domain/repositories/i_account_label_repository.dart';
import 'package:healty_mobile/domain/repositories/i_community_repository.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';
import 'package:healty_mobile/presentation/widgets/medical_profile_onboarding_gate.dart';

class _FakeCommunityRepository implements ICommunityRepository {
  @override
  Future<CommunityMemberEntity> fetchMeTyped() async =>
      const CommunityMemberEntity(
        userId: 'user-a',
        displayName: 'Ayah',
        role: 'admin',
      );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeSessionAuth implements IAuthRepository, ISessionVaultAuth {
  _FakeSessionAuth(this._session);

  StoredAccountSession? _session;
  StoredAccountSession? forcedSession;
  bool failActivation = false;
  int activationCount = 0;

  @override
  bool get isSignedIn => _session != null;

  @override
  StoredAccountSession? get currentAccountSession => _session;

  @override
  Future<void> activateStoredSession({required String refreshToken}) async {
    activationCount++;
    if (failActivation) throw StateError('refresh gagal');
    if (forcedSession != null) {
      _session = forcedSession;
      return;
    }
    _session = refreshToken == 'tok-ibu'
        ? StoredAccountSession(
            userId: 'user-b',
            email: 'ibu@keluarga.id',
            displayName: 'Ibu',
            provider: 'google',
            refreshToken: 'tok-ibu-rotated',
            lastActiveAt: DateTime.now(),
          )
        : StoredAccountSession(
            userId: 'user-a',
            email: 'ayah@keluarga.id',
            displayName: 'Ayah',
            provider: 'google',
            refreshToken: 'tok-ayah-rotated',
            lastActiveAt: DateTime.now(),
          );
  }

  @override
  Future<void> signIn(String email, String password) async {}
  @override
  Future<void> signInWithGoogle() async {}
  @override
  Future<bool> signUp(String email, String password) async => true;
  @override
  Future<void> recoverPassword(String email) async {}
  @override
  Future<void> completePasswordRecovery(
    String callbackUrl,
    String newPassword,
  ) async {}
  @override
  Future<String> getAccessToken() async => 'access';
  @override
  Future<bool> restoreSession() async => isSignedIn;
  @override
  Future<void> signOut() async {
    _session = null;
  }
}

class _FakeAccountLabelRepository implements IAccountLabelRepository {
  String label = '';
  bool failStoredUpdate = false;
  @override
  Future<String> getAccountLabel() async => label;
  @override
  Future<String> updateCurrentAccountLabel(String value) async {
    label = value;
    return value;
  }

  @override
  Future<StoredAccountSession> updateStoredAccountLabel(
    StoredAccountSession account,
    String value,
  ) async {
    final rotated = account.copyWith(
      nickname: value,
      refreshToken: '${account.refreshToken}-rotated',
    );
    if (failStoredUpdate) {
      throw AccountLabelUpdateFailure(
        refreshedSession: rotated.copyWith(nickname: account.nickname),
        cause: StateError('backend unavailable'),
      );
    }
    label = value;
    return rotated;
  }
}

class _DeferredAccountLabelRepository implements IAccountLabelRepository {
  final Completer<String> labelResponse = Completer<String>();

  @override
  Future<String> getAccountLabel() => labelResponse.future;

  @override
  Future<String> updateCurrentAccountLabel(String label) async => label;

  @override
  Future<StoredAccountSession> updateStoredAccountLabel(
    StoredAccountSession account,
    String label,
  ) async => account.copyWith(nickname: label);
}

void main() {
  group('HealtyAppState Multi-Account & Privacy Isolation', () {
    late InMemoryVaultStorage mockStorage;
    late MultiAccountVault vault;
    late HealtyAppState appState;
    late _FakeSessionAuth auth;
    late _FakeAccountLabelRepository labelRepository;

    final acc1 = StoredAccountSession(
      userId: 'user-a',
      email: 'ayah@keluarga.id',
      displayName: 'Ayah',
      provider: 'google',
      refreshToken: 'tok-ayah',
      lastActiveAt: DateTime(2026, 11, 24, 10, 0),
    );

    final acc2 = StoredAccountSession(
      userId: 'user-b',
      email: 'ibu@keluarga.id',
      displayName: 'Ibu',
      nickname: 'Ibu',
      provider: 'google',
      refreshToken: 'tok-ibu',
      lastActiveAt: DateTime(2026, 11, 24, 11, 0),
    );

    setUp(() {
      mockStorage = InMemoryVaultStorage();
      vault = MultiAccountVault(storage: mockStorage);
      auth = _FakeSessionAuth(acc1);
      labelRepository = _FakeAccountLabelRepository();
      appState = HealtyAppState(
        accountVault: vault,
        authRepository: auth,
        accountLabelRepository: labelRepository,
      );
    });

    test(
      'addAccountToVault registers accounts and updates active account',
      () async {
        await appState.addAccountToVault(acc1, setActive: true);
        expect(appState.activeAccount?.userId, 'user-a');
        expect(appState.accountRegistry.accounts.length, 1);

        await appState.addAccountToVault(acc2, setActive: false);
        expect(appState.activeAccount?.userId, 'user-a');
        expect(appState.accountRegistry.accounts.length, 2);
      },
    );

    testWidgets('fresh login resolves role and releases the profile gate', (
      tester,
    ) async {
      final state = HealtyAppState(
        accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
        authRepository: auth,
        accountLabelRepository: labelRepository,
        communityRepository: _FakeCommunityRepository(),
      );
      await state.addAccountToVault(acc1);
      expect(state.isRoleResolved, isFalse);

      await tester.pumpWidget(
        MaterialApp(
          home: MedicalProfileOnboardingGate(
            appState: state,
            child: const Text('Dashboard siap'),
          ),
        ),
      );
      await tester.pump();
      expect(state.isRoleResolved, isTrue);
      expect(find.text('Dashboard siap'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
      state.dispose();
    });

    test('server label lookup does not block session initialization', () async {
      await vault.addAccount(acc1);
      final deferredLabels = _DeferredAccountLabelRepository();
      final state = HealtyAppState(
        accountVault: vault,
        authRepository: auth,
        accountLabelRepository: deferredLabels,
      );

      await state.syncActiveAuthSession(auth);

      expect(state.activeAccount?.userId, 'user-a');
      expect(deferredLabels.labelResponse.isCompleted, isFalse);

      deferredLabels.labelResponse.complete('Ayah');
      await Future<void>.delayed(Duration.zero);
    });

    test('switchAccount purges clinical memory and updates active user (Permenkes 24/2022)', () async {
      await appState.addAccountToVault(acc1, setActive: true);
      await appState.addAccountToVault(acc2, setActive: false);

      // Verify active account
      expect(appState.activeAccount?.userId, 'user-a');
      appState.prepareChatDraft('catatan pribadi Ayah');
      expect(appState.pendingChatDraft, 'catatan pribadi Ayah');

      // Switch to Ibu
      await appState.switchAccount('user-b');

      expect(appState.activeAccount?.userId, 'user-b');
      expect(appState.activeAccount?.displayName, 'Ibu');
      expect(appState.activeAccount?.nickname, 'Ibu');
      expect(appState.pendingChatDraft, isNull);
    });

    test('removeAccountFromVault removes user and updates state', () async {
      await appState.addAccountToVault(acc1, setActive: true);
      await appState.removeAccountFromVault('user-a');

      expect(appState.activeAccount, isNull);
      expect(appState.accountRegistry.accounts.length, 0);
    });

    test(
      'saving inactive account label syncs it and restores active session',
      () async {
        await appState.addAccountToVault(acc1, setActive: true);
        await appState.addAccountToVault(acc2, setActive: false);

        await appState.setAccountNickname('user-b', '  Ibu  ');

        expect(labelRepository.label, 'Ibu');
        expect(appState.activeAccount?.userId, 'user-a');
        expect(auth.currentAccountSession?.userId, 'user-a');
        expect(auth.activationCount, 0);
        final savedTarget = appState.accountRegistry.accounts.firstWhere(
          (account) => account.userId == 'user-b',
        );
        expect(savedTarget.nickname, 'Ibu');
        expect(savedTarget.refreshToken, 'tok-ibu-rotated');
        expect(appState.accountRegistry.activeUserId, 'user-a');
      },
    );

    test(
      'failed inactive label save still retains the rotated target session',
      () async {
        await appState.addAccountToVault(acc1, setActive: true);
        await appState.addAccountToVault(acc2, setActive: false);
        labelRepository.failStoredUpdate = true;

        await expectLater(
          appState.setAccountNickname('user-b', 'Ibu'),
          throwsA(isA<AccountLabelUpdateFailure>()),
        );

        final savedTarget = appState.accountRegistry.accounts.firstWhere(
          (account) => account.userId == 'user-b',
        );
        expect(savedTarget.refreshToken, 'tok-ibu-rotated');
        expect(savedTarget.nickname, 'Ibu');
        expect(appState.activeAccount?.userId, 'user-a');
        expect(auth.activationCount, 0);
      },
    );

    test('failed target refresh leaves the active account unchanged', () async {
      await appState.addAccountToVault(acc1, setActive: true);
      await appState.addAccountToVault(acc2, setActive: false);
      auth.failActivation = true;

      await expectLater(appState.switchAccount('user-b'), throwsStateError);

      expect(appState.activeAccount?.userId, 'user-a');
      expect(appState.accountRegistry.activeUserId, 'user-a');
      expect(auth.currentAccountSession?.userId, 'user-a');
    });

    test(
      'cancelling add-account preserves the current patient context',
      () async {
        await appState.addAccountToVault(acc1, setActive: true);
        appState.prepareChatDraft('pesan yang belum dikirim');

        await appState.addGoogleAccount(auth);

        expect(appState.activeAccount?.userId, 'user-a');
        expect(appState.pendingChatDraft, 'pesan yang belum dikirim');
      },
    );

    test(
      'rejects a refreshed session that belongs to another account',
      () async {
        await appState.addAccountToVault(acc1, setActive: true);
        await appState.addAccountToVault(acc2, setActive: false);
        auth.forcedSession = acc1;

        await expectLater(appState.switchAccount('user-b'), throwsStateError);

        expect(appState.activeAccount?.userId, 'user-a');
        expect(appState.accountRegistry.activeUserId, 'user-a');
      },
    );
  });
}
