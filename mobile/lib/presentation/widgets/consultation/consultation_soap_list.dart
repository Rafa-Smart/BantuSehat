import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/di/service_locator.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../domain/entities/soap_entity.dart';
import '../soap/soap_patient_card.dart';
import '../soap/soap_readonly_sections.dart';
import 'soap_save_button.dart';

/// SOAP yang dikirim pasien di satu konsultasi, tampil dengan format yang sama seperti halaman Catatan SOAP.
class ConsultationSoapList extends StatefulWidget {
  const ConsultationSoapList({
    super.key,
    required this.loader,
    required this.appointmentId,
    required this.emptyText,
    this.pollInterval,
    this.refreshKey = 0,
    this.onRemove,
    this.onSave,
    this.collapsible = false,
  });

  /// Memuat SOAP konsultasi berdasarkan id janji.
  final Future<List<Map<String, dynamic>>> Function(String appointmentId)
  loader;
  final String appointmentId;
  final String emptyText;

  /// Muat ulang otomatis (dokter membaca SOAP baru pasien tanpa menyegarkan layar).
  final Duration? pollInterval;

  /// Naikkan nilainya untuk memuat ulang setelah pasien mengirim atau menarik SOAP.
  final int refreshKey;

  /// Bila diisi, tiap SOAP punya tombol tarik (tampilan pasien).
  final void Function(String recordId)? onRemove;

  /// Bila diisi (tampilan dokter), tiap SOAP punya tombol simpan ke riwayat dokter.
  final Future<void> Function(String recordId)? onSave;

  /// Tiap SOAP terlipat dan dibuka dengan mengetuk judulnya (daftar riwayat pasien).
  final bool collapsible;

  @override
  State<ConsultationSoapList> createState() => _ConsultationSoapListState();
}

class _ConsultationSoapListState extends State<ConsultationSoapList> {
  List<Map<String, dynamic>>? _rows;
  bool _failed = false;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
    final interval = widget.pollInterval;
    if (interval != null) {
      _timer = Timer.periodic(interval, (_) => unawaited(_load()));
    }
  }

  @override
  void didUpdateWidget(covariant ConsultationSoapList oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.refreshKey != widget.refreshKey) unawaited(_load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.loader(widget.appointmentId);
      if (mounted) {
        setState(() {
          _rows = rows;
          _failed = false;
        });
      }
    } catch (_) {
      if (mounted && _rows == null) setState(() => _failed = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final rows = _rows;
    if (rows == null) {
      return _failed
          ? _notice('SOAP konsultasi gagal dimuat. Coba lagi nanti.')
          : const Padding(
              padding: EdgeInsets.all(24),
              child: ContentSkeleton(count: 2),
            );
    }
    if (rows.isEmpty) return _notice(widget.emptyText);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [for (final raw in rows) _entry(raw)],
    );
  }

  Widget _entry(Map<String, dynamic> raw) {
    final record = ServiceLocator.mapSharedSoapRecord(raw);
    if (record == null) {
      return _notice('Format SOAP ini tidak dapat ditampilkan.');
    }
    final latest = raw['latest_medical_profile'];
    final avatar = latest is Map ? latest['avatar_url']?.toString() : null;
    final body = <Widget>[
      if (widget.onSave != null) ...[
        SoapSaveButton(
          alreadySaved: raw['saved'] == true,
          onSave: () => widget.onSave!(record.recordId),
        ),
        const SizedBox(height: 12),
      ],
      SoapPatientCard(patient: record.patient, avatarUrl: avatar),
      const SizedBox(height: 12),
      SoapReadOnlySections(record: record),
    ];
    final title = _title(record, raw['sent_at']?.toString());
    if (widget.collapsible) {
      return Card(
        margin: const EdgeInsets.only(bottom: 12),
        child: ExpansionTile(
          key: PageStorageKey('soap-${record.recordId}'),
          title: Text(title, style: AppTypography.titleMedium),
          subtitle: Text(
            record.subjective.chiefComplaint,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          childrenPadding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
          expandedCrossAxisAlignment: CrossAxisAlignment.stretch,
          children: body,
        ),
      );
    }
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        border: Border.all(color: AppColors.sky100, width: 1.5),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text(title, style: AppTypography.titleMedium)),
              if (widget.onRemove != null)
                TextButton(
                  key: Key('soap-unsend-${record.recordId}'),
                  onPressed: () => widget.onRemove!(record.recordId),
                  child: const Text('Tarik'),
                ),
            ],
          ),
          const SizedBox(height: 10),
          ...body,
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
