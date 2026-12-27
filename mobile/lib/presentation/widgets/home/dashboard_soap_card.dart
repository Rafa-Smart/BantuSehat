import 'package:flutter/material.dart';

import '../../../domain/entities/soap_entity.dart';
import 'dashboard_style.dart';

/// Kartu catatan SOAP terbaru. Ketuk untuk melihat ringkasan S·O·A·P.
class DashboardSoapCard extends StatefulWidget {
  const DashboardSoapCard({
    super.key,
    required this.latest,
    required this.record,
    required this.onOpenRecords,
  });

  final SoapHistoryItemEntity? latest;
  final SoapRecordEntity? record;
  final VoidCallback onOpenRecords;

  @override
  State<DashboardSoapCard> createState() => _DashboardSoapCardState();
}

class _DashboardSoapCardState extends State<DashboardSoapCard> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    final latest = widget.latest;
    return dashboardPanel(
      Column(
        children: [
          _Header(latest: latest, onOpenRecords: widget.onOpenRecords),
          if (latest != null) _summaryRow(latest),
          if (_expanded && latest != null) _details(latest),
          if (latest == null)
            const Text(
              'Catatan SOAP akan muncul setelah disimpan.',
              style: TextStyle(color: dashboardMuted, fontSize: 13),
            ),
          const Divider(color: dashboardBorder),
          InkWell(
            onTap: widget.onOpenRecords,
            child: const Row(
              children: [
                Expanded(
                  child: Text(
                    'Buka catatan lengkap',
                    style: TextStyle(
                      color: dashboardBlue,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                Icon(Icons.chevron_right, color: dashboardBlue),
              ],
            ),
          ),
        ],
      ),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
    );
  }

  Widget _summaryRow(SoapHistoryItemEntity latest) => InkWell(
    onTap: () => setState(() => _expanded = !_expanded),
    child: Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xfff7faff),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          for (final letter in ['S', 'O', 'A', 'P'])
            CircleAvatar(
              radius: 10,
              backgroundColor: dashboardBlue,
              child: Text(
                letter,
                style: const TextStyle(fontSize: 10, color: Colors.white),
              ),
            ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              latest.clinicalSummary.isNotEmpty
                  ? latest.clinicalSummary
                  : latest.chiefComplaint,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 13),
            ),
          ),
          Icon(_expanded ? Icons.keyboard_arrow_up : Icons.keyboard_arrow_down),
        ],
      ),
    ),
  );

  Widget _details(SoapHistoryItemEntity latest) {
    final record = widget.record;
    if (record == null || record.recordId != latest.recordId) {
      return _SoapBlock(
        letter: 'S',
        title: 'Keluhan',
        body: latest.chiefComplaint.isNotEmpty
            ? latest.chiefComplaint
            : latest.clinicalSummary,
      );
    }
    final plan = record.plan.referralRecommendation.isNotEmpty
        ? record.plan.referralRecommendation
        : (record.plan.firstAidAction.isNotEmpty
              ? record.plan.firstAidAction
              : 'Belum ada rencana.');
    return Column(
      children: [
        _SoapBlock(
          letter: 'S',
          title: 'Keluhan',
          body: record.subjective.chiefComplaint,
        ),
        _SoapBlock(
          letter: 'O',
          title: 'Hasil pemeriksaan',
          body: record.objective.summary,
          emptyText: 'Belum ada hasil pemeriksaan.',
          asRows: true,
        ),
        _SoapBlock(
          letter: 'A',
          title: 'Penilaian',
          body: record.assessment.clinicalImpression,
          emptyText: 'Belum ada asesmen.',
        ),
        _SoapBlock(letter: 'P', title: 'Rencana', body: plan),
      ],
    );
  }
}

/// Satu bagian SOAP yang terbaca: judul awam, isi "Label: nilai" dipecah per baris.
class _SoapBlock extends StatelessWidget {
  const _SoapBlock({
    required this.letter,
    required this.title,
    required this.body,
    this.emptyText = 'Belum diisi.',
    this.asRows = false,
  });

  final String letter;
  final String title;
  final String body;
  final String emptyText;
  final bool asRows;

  List<MapEntry<String, String>>? get _rows {
    if (!asRows) return null;
    final lines = body
        .split('\n')
        .map((line) => line.trim())
        .where((line) => line.isNotEmpty)
        .toList();
    final rows = <MapEntry<String, String>>[];
    for (final line in lines) {
      final at = line.indexOf(': ');
      if (at <= 0) return null;
      rows.add(MapEntry(line.substring(0, at), line.substring(at + 2)));
    }
    return rows.length > 1 ? rows : null;
  }

  @override
  Widget build(BuildContext context) {
    final text = body.trim().isEmpty ? emptyText : body.trim();
    final rows = body.trim().isEmpty ? null : _rows;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xfff7faff),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: dashboardBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 11,
                backgroundColor: dashboardBlue,
                child: Text(
                  letter,
                  style: const TextStyle(fontSize: 11, color: Colors.white),
                ),
              ),
              const SizedBox(width: 8),
              Text(
                title,
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                  color: dashboardInk,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          if (rows == null)
            Text(text, style: const TextStyle(fontSize: 14, height: 1.45))
          else
            for (final row in rows)
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        row.key,
                        style: const TextStyle(
                          fontSize: 13,
                          color: dashboardMuted,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Flexible(
                      child: Text(
                        row.value,
                        textAlign: TextAlign.right,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
        ],
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.latest, required this.onOpenRecords});

  final SoapHistoryItemEntity? latest;
  final VoidCallback onOpenRecords;

  @override
  Widget build(BuildContext context) {
    final createdAt = latest?.createdAt ?? '';
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Catatan SOAP',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: dashboardInk,
                ),
              ),
              Text(
                latest == null
                    ? 'Belum ada catatan'
                    : 'Terbaru · ${createdAt.length >= 10 ? createdAt.substring(0, 10) : createdAt}',
                style: const TextStyle(fontSize: 12, color: dashboardMuted),
              ),
            ],
          ),
        ),
        IconButton(
          onPressed: onOpenRecords,
          tooltip: 'Buka catatan dan bagikan QR',
          icon: const Icon(Icons.qr_code, color: dashboardBlue),
        ),
      ],
    );
  }
}
