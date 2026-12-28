import 'package:flutter/material.dart';

import '../../../core/di/service_locator.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../domain/entities/soap_entity.dart';
import '../soap/soap_patient_card.dart';
import '../soap/soap_readonly_sections.dart';

/// SOAP yang dikirim pasien di satu konsultasi, tampil dengan format yang sama seperti halaman Catatan SOAP.
class ConsultationSoapList extends StatefulWidget {
  const ConsultationSoapList({
    super.key,
    required this.loader,
    required this.appointmentId,
    required this.emptyText,
  });

  /// Memuat SOAP konsultasi berdasarkan id janji.
  final Future<List<Map<String, dynamic>>> Function(String appointmentId)
  loader;
  final String appointmentId;
  final String emptyText;

  @override
  State<ConsultationSoapList> createState() => _ConsultationSoapListState();
}

class _ConsultationSoapListState extends State<ConsultationSoapList> {
  late final Future<List<Map<String, dynamic>>> _future = widget.loader(
    widget.appointmentId,
  );

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: _future,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Padding(
            padding: EdgeInsets.all(24),
            child: ContentSkeleton(count: 2),
          );
        }
        if (snapshot.hasError) {
          return _notice('SOAP konsultasi gagal dimuat. Coba lagi nanti.');
        }
        final rows = snapshot.data ?? const [];
        if (rows.isEmpty) return _notice(widget.emptyText);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [for (final raw in rows) _entry(raw)],
        );
      },
    );
  }

  Widget _entry(Map<String, dynamic> raw) {
    final record = ServiceLocator.mapSharedSoapRecord(raw);
    if (record == null) {
      return _notice('Format SOAP ini tidak dapat ditampilkan.');
    }
    final latest = raw['latest_medical_profile'];
    final avatar = latest is Map ? latest['avatar_url']?.toString() : null;
    return Padding(
      padding: const EdgeInsets.only(bottom: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            _title(record, raw['sent_at']?.toString()),
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 10),
          SoapPatientCard(patient: record.patient, avatarUrl: avatar),
          const SizedBox(height: 12),
          SoapReadOnlySections(record: record),
        ],
      ),
    );
  }

  String _title(SoapRecordEntity record, String? sentAt) {
    final time = DateTime.tryParse(sentAt ?? '')?.toLocal();
    if (time == null) return record.recordNumber;
    String two(int v) => v.toString().padLeft(2, '0');
    return '${record.recordNumber} · dikirim ${two(time.day)}/${two(time.month)}/${time.year} ${two(time.hour)}:${two(time.minute)}';
  }

  Widget _notice(String text) => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: AppColors.sky100,
      borderRadius: BorderRadius.circular(14),
    ),
    child: Text(text, style: AppTypography.bodyMedium),
  );
}

/// Sheet penuh berisi SOAP yang dikirim pasien di satu konsultasi.
Future<void> showConsultationSoapSheet(
  BuildContext context, {
  required Future<List<Map<String, dynamic>>> Function(String) loader,
  required String appointmentId,
  required String title,
  required String emptyText,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (sheetContext) => SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(sheetContext).height * 0.85,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          children: [
            Text(title, style: AppTypography.titleMedium),
            const SizedBox(height: 12),
            ConsultationSoapList(
              loader: loader,
              appointmentId: appointmentId,
              emptyText: emptyText,
            ),
          ],
        ),
      ),
    ),
  );
}
