import 'package:flutter/material.dart';

import '../../../domain/entities/community_entities.dart';
import 'consultation_note_editor.dart';

/// Sheet penuh untuk menulis catatan satu janji; `onSave` melempar galat bila gagal.
Future<void> showConsultationNoteSheet(
  BuildContext context, {
  required AppointmentEntity appointment,
  required Future<void> Function(String note, bool share) onSave,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (sheetContext) => Padding(
      padding: EdgeInsets.fromLTRB(
        16,
        0,
        16,
        MediaQuery.viewInsetsOf(sheetContext).bottom + 16,
      ),
      child: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              appointment.patientName ?? 'Pasien',
              style: Theme.of(sheetContext).textTheme.titleMedium,
            ),
            const SizedBox(height: 4),
            if (appointment.note.isNotEmpty)
              Text('Keluhan: ${appointment.note}'),
            const SizedBox(height: 12),
            ConsultationNoteEditor(
              initialNote: appointment.doctorNote,
              initialShared: appointment.doctorNoteShared,
              onSave: (note, share) async {
                await onSave(note, share);
                if (sheetContext.mounted) Navigator.pop(sheetContext);
              },
            ),
          ],
        ),
      ),
    ),
  );
}
