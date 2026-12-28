import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import 'consultation_note_editor.dart';

/// Panel kerja ruang video. Dokter: SOAP pasien, riwayat, keluhan, catatan. Pasien: kirim SOAP, keluhan, catatan dokter.
class ConsultationSidePanel extends StatelessWidget {
  final String complaint;
  final String doctorNote;
  final bool noteShared;
  final bool isDoctorOwner;
  final bool canWriteNote;
  final Future<void> Function(String note, bool share) onSave;

  /// Isi tab SOAP (dokter membaca dan menyimpan; pasien mengirim). Null bila janji belum terkonfirmasi.
  final Widget? soapView;

  /// Isi tab Riwayat (khusus dokter): semua SOAP lama pasien ini.
  final Widget? historyView;

  const ConsultationSidePanel({
    super.key,
    required this.complaint,
    required this.doctorNote,
    required this.noteShared,
    required this.isDoctorOwner,
    required this.canWriteNote,
    required this.onSave,
    this.soapView,
    this.historyView,
  });

  @override
  Widget build(BuildContext context) {
    // Tab SOAP hanya ada bila janji sudah terkonfirmasi (views diisi oleh layar).
    final tabs = <(String, Widget)>[
      if (soapView != null) (isDoctorOwner ? 'SOAP' : 'Kirim SOAP', soapView!),
      if (isDoctorOwner && historyView != null) ('Riwayat', historyView!),
      ('Keluhan', _complaintView()),
      ('Catatan', _notesView()),
    ];
    return DefaultTabController(
      length: tabs.length,
      child: Column(
        children: [
          TabBar(
            isScrollable: tabs.length > 3,
            tabAlignment: tabs.length > 3 ? TabAlignment.start : null,
            tabs: [for (final tab in tabs) Tab(text: tab.$1)],
          ),
          Expanded(
            child: TabBarView(
              children: [for (final tab in tabs) _scroll(tab.$2)],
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
