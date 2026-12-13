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
}
