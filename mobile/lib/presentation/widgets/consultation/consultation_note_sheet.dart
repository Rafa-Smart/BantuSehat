import 'package:flutter/material.dart';

import '../../../domain/entities/community_entities.dart';
import 'consultation_note_editor.dart';
import 'consultation_soap_list.dart';

/// Sheet penuh untuk menulis catatan satu janji; `onSave` melempar galat bila gagal.
Future<void> showConsultationNoteSheet(
  BuildContext context, {
  required AppointmentEntity appointment,
  required Future<List<Map<String, dynamic>>> Function(String) soapLoader,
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
            _NoteSoapTabs(
              appointment: appointment,
              soapLoader: soapLoader,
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

/// Dua tab: catatan dokter (bisa dikirim ke pasien) dan SOAP yang dikirim pasien.
class _NoteSoapTabs extends StatefulWidget {
  const _NoteSoapTabs({
    required this.appointment,
    required this.soapLoader,
    required this.onSave,
  });

  final AppointmentEntity appointment;
  final Future<List<Map<String, dynamic>>> Function(String) soapLoader;
  final Future<void> Function(String note, bool share) onSave;

  @override
  State<_NoteSoapTabs> createState() => _NoteSoapTabsState();
}

class _NoteSoapTabsState extends State<_NoteSoapTabs> {
  bool _showSoap = false;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SegmentedButton<bool>(
          segments: const [
            ButtonSegment(value: false, label: Text('Catatan dokter')),
            ButtonSegment(value: true, label: Text('SOAP dari pasien')),
          ],
          selected: {_showSoap},
          onSelectionChanged: (value) =>
              setState(() => _showSoap = value.first),
        ),
        const SizedBox(height: 12),
        if (_showSoap)
          ConsultationSoapList(
            loader: widget.soapLoader,
            pollInterval: const Duration(seconds: 5),
            appointmentId: widget.appointment.id,
            emptyText: 'Pasien belum mengirim SOAP di konsultasi ini. SOAP yang dikirim saat video call akan muncul di sini.',
          )
        else
          ConsultationNoteEditor(
            initialNote: widget.appointment.doctorNote,
            initialShared: widget.appointment.doctorNoteShared,
            onSave: widget.onSave,
          ),
      ],
    );
  }
}
