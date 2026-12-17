import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/presentation/widgets/community/doctor_next_slot_badge.dart';
import 'package:healty_mobile/presentation/widgets/community/member_profile_actions.dart';

final _now = DateTime(2026, 12, 14, 10);

CommunityMemberEntity _member({
  String role = 'doctor',
  bool chatAllowed = false,
  bool viewerIsSelf = false,
}) => CommunityMemberEntity(
  userId: 'm1',
  displayName: 'Anggota',
  role: role,
  chatAllowed: chatAllowed,
  viewerIsSelf: viewerIsSelf,
);

Future<void> _pump(WidgetTester tester, Widget child) => tester.pumpWidget(
  MaterialApp(
    home: Scaffold(body: SingleChildScrollView(child: child)),
  ),
);

Widget _actions(CommunityMemberEntity member) => MemberProfileActions(
  member: member,
  onToggleFollow: () {},
  onChat: () {},
  onSchedule: () {},
);

void main() {
  group('DoctorNextSlotBadge', () {
    testWidgets('shows the nearest free slot', (tester) async {
      await _pump(
        tester,
        DoctorNextSlotBadge(
          nextSlotAt: DateTime(2026, 12, 15, 9).toUtc().toIso8601String(),
          now: _now,
        ),
      );
      expect(find.text('Terdekat: Besok 09:00'), findsOneWidget);
    });

    testWidgets('says there is no schedule yet', (tester) async {
      await _pump(tester, DoctorNextSlotBadge(nextSlotAt: null, now: _now));
      expect(find.text('Belum ada jadwal'), findsOneWidget);
    });
  });

  group('MemberProfileActions', () {
    testWidgets('doctor without approved appointment: schedule, no DM', (
      tester,
    ) async {
      await _pump(tester, _actions(_member()));

      expect(find.text('Jadwalkan konsultasi'), findsOneWidget);
      expect(find.text('Kirim DM'), findsNothing);
      expect(
        find.text(
          'Chat dengan dokter dibuka setelah janji konsultasi disetujui.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('doctor with an approved appointment: DM unlocked', (
      tester,
    ) async {
      await _pump(tester, _actions(_member(chatAllowed: true)));

      expect(find.text('Jadwalkan konsultasi'), findsOneWidget);
      expect(find.text('Kirim DM'), findsOneWidget);
    });

    testWidgets('regular member keeps DM and has no scheduling', (
      tester,
    ) async {
      await _pump(tester, _actions(_member(role: 'patient')));

      expect(find.text('Kirim DM'), findsOneWidget);
      expect(find.text('Jadwalkan konsultasi'), findsNothing);
    });

    testWidgets('own profile has no actions', (tester) async {
      await _pump(tester, _actions(_member(viewerIsSelf: true)));

      expect(find.text('Ikuti'), findsNothing);
      expect(find.text('Kirim DM'), findsNothing);
    });
  });
}
