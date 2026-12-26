import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/presentation/widgets/consultation/consultation_note_editor.dart';
import 'package:healty_mobile/presentation/widgets/consultation/consultation_side_panel.dart';

void main() {
  test('entitas janji membaca status berbagi dan simpanan pasien', () {
    final saved = AppointmentEntity.fromJson({
      'id': 'a',
      'status': 'completed',
      'doctor_id': 'd',
      'patient_id': 'p',
      'doctor_note': 'Minum air',
      'doctor_note_shared': true,
      'patient_note_saved_at': '2026-12-26T05:00:00Z',
    });
    expect(saved.doctorNoteShared, isTrue);
    expect(saved.noteSavedByPatient, isTrue);
    final plain = AppointmentEntity.fromJson({
      'id': 'a',
      'status': 'completed',
      'doctor_id': 'd',
      'patient_id': 'p',
    });
    expect(plain.doctorNoteShared, isFalse);
    expect(plain.noteSavedByPatient, isFalse);
  });

  testWidgets('editor mengirim catatan dan pilihan bagikan ke pasien', (
    tester,
  ) async {
    String? note;
    bool? share;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: ConsultationNoteEditor(
              initialNote: '',
              initialShared: false,
              onSave: (n, s) async {
                note = n;
                share = s;
              },
            ),
          ),
        ),
      ),
    );
    await tester.enterText(
      find.byKey(const Key('consultation-note-field')),
      '  Istirahat cukup  ',
    );
    await tester.tap(find.byKey(const Key('consultation-note-share')));
    await tester.pump();
    await tester.tap(find.byKey(const Key('consultation-note-save')));
    await tester.pumpAndSettle();
    expect(note, 'Istirahat cukup');
    expect(share, isTrue);
  });

  testWidgets('pasien hanya membaca catatan dokter, tanpa editor', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            height: 500,
            child: ConsultationSidePanel(
              complaint: 'Demam',
              doctorNote: 'Minum air hangat',
              noteShared: true,
              isDoctorOwner: false,
              canWriteNote: false,
              onSave: (_, _) async {},
            ),
          ),
        ),
      ),
    );
    expect(find.text('Demam'), findsOneWidget);
    await tester.tap(find.text('Catatan'));
    await tester.pumpAndSettle();
    expect(find.text('Minum air hangat'), findsOneWidget);
    expect(find.byKey(const Key('consultation-note-field')), findsNothing);
  });
}
