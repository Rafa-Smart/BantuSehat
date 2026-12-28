import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/domain/repositories/i_community_repository.dart';
import 'package:healty_mobile/presentation/screens/community_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets('community header, filter menu and compose button work', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 680);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    final repo = _CommunityRepository();
    final state = HealtyAppState(
      accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
      communityRepository: repo,
    );
    addTearDown(state.dispose);
    await tester.pumpWidget(
      MaterialApp(home: CommunityScreen(appState: state)),
    );
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('community-search')), findsOneWidget);
    expect(find.byKey(const Key('community-compose')), findsOneWidget);
    expect(find.byTooltip('Pesan langsung'), findsOneWidget);
    expect(find.byTooltip('Profil komunitas'), findsOneWidget);

    await tester.tap(find.byKey(const Key('community-more')));
    await tester.pumpAndSettle();
    expect(find.text('Konsultasi Saya'), findsOneWidget);
    expect(find.text('Daftar Sebagai Dokter'), findsNothing);
    await tester.tapAt(const Offset(5, 400));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('community-filter')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Disimpan'));
    await tester.pumpAndSettle();

    expect(find.text('Disimpan'), findsOneWidget);
    expect(repo.savedRequests, 1);
    expect(repo.memberRequests, 1);
    expect(repo.doctorRequests, 1);
    expect(tester.takeException(), isNull);
  });
}

class _CommunityRepository implements ICommunityRepository {
  int savedRequests = 0;
  int memberRequests = 0;
  int doctorRequests = 0;

  @override
  Future<CommunityMemberEntity> fetchMeTyped() async {
    memberRequests++;
    return const CommunityMemberEntity(
      userId: 'test-member',
      displayName: 'Anggota',
    );
  }

  @override
  Future<List<CommunityPostEntity>> fetchPostsTyped({
    String sort = 'new',
    int limit = 20,
    int offset = 0,
    String search = '',
    bool authenticated = true,
  }) async => const [];

  @override
  Future<List<CommunityPostEntity>> fetchSavedPostsTyped({
    int limit = 20,
  }) async {
    savedRequests++;
    return const [];
  }

  @override
  Future<List<CommunityMemberEntity>> fetchDoctorsTyped({
    bool authenticated = true,
  }) async {
    doctorRequests++;
    return const [];
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
