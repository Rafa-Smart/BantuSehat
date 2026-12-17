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
    final text = record != null && record.recordId == latest.recordId
        ? 'S · Subjektif: ${record.subjective.chiefComplaint}\n'
              'O · Objektif: ${record.objective.summary}\n'
              'A · Asesmen: ${record.assessment.clinicalImpression}\n'
              'P · Rencana: ${record.plan.referralRecommendation}'
        : 'Keluhan: ${latest.chiefComplaint}\nRingkasan: ${latest.clinicalSummary}';
    return Padding(
      padding: const EdgeInsets.all(10),
      child: Text(text, style: const TextStyle(fontSize: 13)),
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
