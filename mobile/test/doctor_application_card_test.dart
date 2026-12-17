import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/presentation/controllers/doctor_application_controller.dart';
import 'package:healty_mobile/presentation/widgets/doctor_application_card.dart';

DoctorApplicationController _controller() => DoctorApplicationController(
  applyProfile: (_, _) async {},
  uploadProof: (File _) async {},
  reload: () async {},
);

void main() {
  const applicant = CommunityMemberEntity(
    userId: 'u1',
    displayName: 'Dr. Uji',
    role: 'doctor_applicant',
  );

  testWidgets('rejected shows admin note and reapply action', (tester) async {
    final c = _controller()
      ..update(
        role: 'doctor_applicant',
        doctorStatus: 'rejected',
        note: 'STR tidak terbaca',
      );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: DoctorApplicationCard(controller: c, member: applicant),
        ),
      ),
    );
    expect(find.text('Pengajuan dokter ditolak'), findsOneWidget);
    expect(find.text('Catatan admin: STR tidak terbaca'), findsOneWidget);
    expect(find.text('Ajukan Ulang Verifikasi'), findsOneWidget);
  });

  testWidgets('pending shows review text and reapply action', (tester) async {
    final c = _controller()
      ..update(role: 'doctor_applicant', doctorStatus: 'pending');
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: DoctorApplicationCard(controller: c, member: applicant),
        ),
      ),
    );
    expect(find.text('Pengajuan dokter sedang ditinjau'), findsOneWidget);
    expect(find.text('Perbarui Pengajuan'), findsOneWidget);
  });

  testWidgets('suspended shows suspension with fallback note', (tester) async {
    final c = _controller()
      ..update(role: 'doctor_applicant', doctorStatus: 'suspended');
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: DoctorApplicationCard(controller: c, member: applicant),
        ),
      ),
    );
    expect(
      find.text('Akses konsultasi dokter sedang ditangguhkan'),
      findsOneWidget,
    );
    expect(
      find.text('Hubungi admin BantuSehat untuk informasi lebih lanjut.'),
      findsOneWidget,
    );
  });

  group('keluar dari mode dokter', () {
    const patient = CommunityMemberEntity(
      userId: 'u2',
      displayName: 'Uji Pasien',
      role: 'patient',
    );

    Future<void> pump(
      WidgetTester tester,
      CommunityMemberEntity member,
      VoidCallback? onLeave,
    ) async {
      final c = _controller()..update(role: member.role, doctorStatus: 'none');
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: DoctorApplicationCard(
                controller: c,
                member: member,
                onLeaveDoctorMode: onLeave,
              ),
            ),
          ),
        ),
      );
    }

    testWidgets('akun yang belum mengajukan bisa kembali ke beranda pasien', (
      tester,
    ) async {
      var left = 0;
      await pump(tester, patient, () => left++);

      await tester.tap(
        find.text('Saya bukan dokter, kembali ke beranda pasien'),
      );

      expect(left, 1);
    });

    testWidgets('tidak ditawarkan saat sudah menjadi calon dokter', (
      tester,
    ) async {
      await pump(tester, applicant, () {});

      expect(
        find.text('Saya bukan dokter, kembali ke beranda pasien'),
        findsNothing,
      );
    });

    testWidgets('tidak muncul bila layar tidak menyediakan aksinya', (
      tester,
    ) async {
      await pump(tester, patient, null);

      expect(
        find.text('Saya bukan dokter, kembali ke beranda pasien'),
        findsNothing,
      );
    });
  });
}
