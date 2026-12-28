import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/soap_entity.dart';
import 'soap_document_extras.dart';
import 'soap_overview_cards.dart';
import 'soap_source_blocks.dart';

/// Isi catatan SOAP persis seperti tampilan pasien, tanpa tombol ubah (dibaca dokter lewat QR).
class SoapReadOnlySections extends StatelessWidget {
  const SoapReadOnlySections({super.key, required this.record});

  final SoapRecordEntity record;

  @override
  Widget build(BuildContext context) {
    final s = record.subjective;
    final o = record.objective;
    final a = record.assessment;
    final p = record.plan;
    return Column(
      key: const Key('soap-readonly-sections'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SoapNarrativeTimeline(record: record),
        const SizedBox(height: 12),
        _Section(
          code: 'S',
          title: 'Keluhan (S)',
          children: [
            SoapSourceBadge(kind: s.sourceKind),
            if (s.complaintPending)
              const SoapNoticeBox(text: 'Keluhan belum diisi pasien.')
            else
              Text(
                'Keluhan utama: ${s.chiefComplaint.trim().isEmpty ? 'Belum tercatat' : s.chiefComplaint.trim()}',
                style: AppTypography.bodyMedium.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
            if (s.painScale != null || s.durationDays != null)
              Text(
                [
                  if (s.painScale != null) 'Nyeri: ${s.painScale}/10',
                  if (s.durationDays != null) 'Durasi: ${s.durationDays} hari',
                ].join(' • '),
                style: AppTypography.bodyMedium,
              ),
            if (s.consultationSummary?.trim().isNotEmpty == true)
              Text(
                'Ringkasan: ${s.consultationSummary!.trim()}',
                style: AppTypography.bodyMedium,
              ),
            SoapQaList(items: s.qa),
          ],
        ),
        _Section(
          code: 'O',
          title: 'Hasil pemeriksaan (O)',
          children: [
            if (o.omittedReason.isNotEmpty)
              SoapNoticeBox(text: o.omittedReason),
            SoapOverviewCards(items: o.overview),
            SoapExamCards(exams: o.structured, expandSheets: true),
            if (o.notes.isNotEmpty)
              Text('Catatan: ${o.notes}', style: AppTypography.bodyMedium),
            if (o.summary.trim().isNotEmpty)
              Text(o.summary.trim(), style: AppTypography.bodyMedium),
            if (o.structured.isEmpty)
              for (final f in [
                ...o.labFindings,
                ...o.skinFindings,
                ...o.woundFindings,
              ])
                Text('• $f', style: AppTypography.bodyMedium),
          ],
        ),
        _Section(
          code: 'A',
          title: 'Penilaian (A)',
          children: [
            _kv('Dugaan', a.primaryDiagnoses.join('; ')),
            _kv('Kode ICD-10', a.icd10Codes.join('; ')),
            _kv('Ringkasan', a.clinicalImpression),
          ],
        ),
        _Section(
          code: 'P',
          title: 'Rencana (P)',
          children: [
            _kv('Rujukan', p.referralRecommendation),
            _kv('Fasilitas', p.nearestReferralFacility ?? ''),
            _kv('Terapi', p.suggestedMedications.join('; ')),
            _kv('Perawatan', p.firstAidAction),
          ],
        ),
      ],
    );
  }

  static Widget _kv(String label, String value) => Text(
    '$label: ${value.trim().isEmpty ? 'Belum tercatat' : value.trim()}',
    style: AppTypography.bodyMedium,
  );
}

class _Section extends StatelessWidget {
  const _Section({
    required this.code,
    required this.title,
    required this.children,
  });

  final String code;
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '$code · $title',
            style: AppTypography.titleMedium.copyWith(
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 8),
          ...children,
        ],
      ),
    );
  }
}
