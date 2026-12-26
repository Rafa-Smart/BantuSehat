import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import 'consultation_note_editor.dart';

/// Panel keluhan + catatan di ruang video. Dokter menulis catatan; pasien membaca catatan yang dibagikan.
class ConsultationSidePanel extends StatelessWidget {
  final String complaint;
  final String doctorNote;
  final bool noteShared;
  final bool isDoctorOwner;
  final bool canWriteNote;
  final Future<void> Function(String note, bool share) onSave;

  const ConsultationSidePanel({
    super.key,
    required this.complaint,
    required this.doctorNote,
    required this.noteShared,
    required this.isDoctorOwner,
    required this.canWriteNote,
    required this.onSave,
  });

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Column(
        children: [
          const TabBar(
            tabs: [
              Tab(text: 'Keluhan'),
              Tab(text: 'Catatan'),
            ],
          ),
          Expanded(
            child: TabBarView(
              children: [_scroll(_complaintView()), _scroll(_notesView())],
            ),
          ),
        ],
      ),
    );
  }

  Widget _scroll(Widget child) =>
      SingleChildScrollView(padding: const EdgeInsets.all(16), child: child);

  Widget _complaintView() => _InfoBox(
    title: isDoctorOwner ? 'Keluhan pasien' : 'Keluhan Anda',
    text: complaint.isEmpty
        ? 'Pasien tidak menuliskan keluhan saat membuat janji.'
        : complaint,
  );

  Widget _notesView() {
    if (isDoctorOwner) {
      if (!canWriteNote) {
        return const _InfoBox(
          title: 'Catatan klinis',
          text: 'Catatan dapat ditulis pada janji terkonfirmasi atau selesai.',
        );
      }
      return ConsultationNoteEditor(
        initialNote: doctorNote,
        initialShared: noteShared,
        onSave: onSave,
      );
    }
    return _InfoBox(
      title: 'Catatan dokter',
      text: doctorNote.isEmpty
          ? 'Dokter belum membagikan catatan. Catatan yang dikirim dokter akan muncul di sini.'
          : doctorNote,
      highlighted: doctorNote.isNotEmpty,
    );
  }
}

class _InfoBox extends StatelessWidget {
  final String title;
  final String text;
  final bool highlighted;

  const _InfoBox({
    required this.title,
    required this.text,
    this.highlighted = false,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
        ),
        const SizedBox(height: 8),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: highlighted ? AppColors.sky200 : AppColors.sky100,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Text(text, style: const TextStyle(fontSize: 14, height: 1.4)),
        ),
      ],
    );
  }
}
