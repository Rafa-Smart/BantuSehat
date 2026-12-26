import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/domain/repositories/i_community_repository.dart';
import 'package:healty_mobile/presentation/widgets/community/patient_doctor_finder.dart';

class _FakeRepo implements ICommunityRepository {
  @override
  Future<List<CommunityMemberEntity>> fetchDoctorsTyped({
    bool authenticated = true,
  }) async => [
    CommunityMemberEntity.fromJson({
      'user_id': '1',
      'display_name': 'Anggota 75d1d1ef',
      'username': 'udin1',
      'specialty': 'wertyui',
      'role': 'doctor',
    }),
    CommunityMemberEntity.fromJson({
      'user_id': '2',
      'display_name': 'dr. Laras',
      'username': 'dr_laras',
      'specialty': 'Penyakit Dalam',
      'role': 'doctor',
    }),
  ];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  testWidgets('menampilkan daftar dokter dan menyaring lewat username', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: PatientDoctorFinder(
              repository: _FakeRepo(),
              onOpenProfile: (_) {},
              onOpenSchedule: (_) {},
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('dr. Laras'), findsOneWidget);
    expect(find.text('Anggota 75d1d1ef'), findsOneWidget);

    await tester.enterText(find.byKey(const Key('doctor-finder-search')), 'udin1');
    await tester.pump();

    expect(find.text('dr. Laras'), findsNothing);
    expect(find.text('Anggota 75d1d1ef'), findsOneWidget);
  });
}
