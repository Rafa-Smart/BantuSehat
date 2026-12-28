part of 'soap_rme_screen.dart';

extension _SoapRmeSections on _SoapRmeScreenState {
  Widget _buildSoapSectionHeader({
    required String code,
    required String title,
    required String description,
    required IconData icon,
    required Color color,
  }) {
    final highContrast = MediaQuery.highContrastOf(context);
    final sectionColor = highContrast ? AppColors.textMain : color;
    return Row(
      children: [
        Container(
          width: 42,
          height: 42,
          decoration: BoxDecoration(
            color: highContrast
                ? Colors.white
                : sectionColor.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: highContrast
                  ? sectionColor
                  : sectionColor.withValues(alpha: 0.18),
              width: highContrast ? 1.5 : 1,
            ),
          ),
          child: Icon(icon, color: sectionColor, size: 21),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: highContrast
                          ? Colors.white
                          : sectionColor.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(6),
                      border: highContrast
                          ? Border.all(color: sectionColor, width: 1.5)
                          : null,
                    ),
                    child: Text(
                      code,
                      style: AppTypography.caption.copyWith(
                        color: sectionColor,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  const SizedBox(width: 7),
                  Flexible(
                    child: Semantics(
                      header: true,
                      child: Text(
                        title,
                        style: AppTypography.titleMedium.copyWith(fontSize: 16),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 2),
              Text(
                description,
                style: AppTypography.caption.copyWith(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildSubjectiveSection(SoapRecordEntity record) {
    final s = record.subjective;
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'S',
            title: 'Keluhan Anda (S)',
            description: 'Keluhan dan riwayat',
            icon: Icons.person_search_rounded,
            color: AppColors.sky500,
          ),
          SoapEditButton(
            section: 'subjective',
            edited: record.editedSections.contains('subjective'),
            onPressed: () => editSoapSubjective(context, _edit, record),
          ),
          SoapSourceBadge(kind: s.sourceKind),
          if (s.complaintPending)
            const SoapNoticeBox(
              text: 'Keluhan belum diisi. Untuk deteksi dini atau pindai bagian ini opsional; isi sendiri lewat tombol Ubah bila ada keluhan.',
            )
          else
            Text(
              'Keluhan Utama: ${s.chiefComplaint.trim().isEmpty ? 'Belum tercatat' : s.chiefComplaint.trim()}',
              style: const TextStyle(
                color: AppColors.textMain,
                fontSize: 14,
                fontWeight: FontWeight.w600,
              ),
            ),
          if (s.painScale != null || s.durationDays != null) ...[
            const SizedBox(height: 4),
            Text(
              [
                if (s.painScale != null) 'Tingkat nyeri: ${s.painScale}/10',
                if (s.durationDays != null)
                  'Sudah berapa lama: ${s.durationDays} hari',
              ].join(' • '),
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textBody,
                fontSize: 13,
              ),
            ),
          ],
          if (s.consultationSummary?.trim().isNotEmpty == true) ...[
            const SizedBox(height: 6),
            Text(
              'Ringkasan: ${s.consultationSummary!.trim()}',
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textBody,
                fontSize: 13,
              ),
            ),
          ],
          SoapQaList(items: s.qa),
        ],
      ),
    );
  }

  Widget _buildObjectiveSection(SoapRecordEntity record) {
    final o = record.objective;
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'O',
            title: 'Hasil pemeriksaan (O)',
            description: 'Temuan pemeriksaan',
            icon: Icons.biotech_rounded,
            color: AppColors.triageYellow,
          ),
          SoapEditButton(
            section: 'objective',
            edited: record.editedSections.contains('objective'),
            onPressed: () => editSoapObjective(context, _edit, record),
          ),
          if (o.omittedReason.isNotEmpty) SoapNoticeBox(text: o.omittedReason),
          SoapOverviewCards(items: o.overview),
          SoapExamCards(exams: o.structured),
          if (o.notes.isNotEmpty)
            Text('Catatan: ${o.notes}', style: AppTypography.bodySmall),
          if (o.summary.trim().isNotEmpty) ...[
            Text(
              o.summary.trim(),
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
          ],
          if (o.labFindings.isNotEmpty) ...[
            Text(
              'Temuan Laboratorium (LOINC):',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            ...o.labFindings.map(
              (f) => Text(
                '• $f',
                style: const TextStyle(
                  color: AppColors.textMain,
                  fontSize: 13,
                  height: 1.4,
                ),
              ),
            ),
            const SizedBox(height: 6),
          ],
          if (o.skinFindings.isNotEmpty) ...[
            Text(
              'Temuan skrining kulit berbantuan AI:',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            ...o.skinFindings.map(
              (f) => Text(
                '• $f',
                style: const TextStyle(
                  color: AppColors.textMain,
                  fontSize: 13,
                  height: 1.4,
                ),
              ),
            ),
            const SizedBox(height: 6),
          ],
          if (o.woundFindings.isNotEmpty) ...[
            Text(
              'Temuan Luka (WoundScan):',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            ...o.woundFindings.map(
              (f) => Text(
                '• $f',
                style: const TextStyle(
                  color: AppColors.textMain,
                  fontSize: 13,
                  height: 1.4,
                ),
              ),
            ),
          ],
          if (o.summary.trim().isEmpty &&
              o.structured.isEmpty &&
              o.omittedReason.isEmpty &&
              o.notes.isEmpty &&
              o.labFindings.isEmpty &&
              o.skinFindings.isEmpty &&
              o.woundFindings.isEmpty)
            Text(
              'Belum ada hasil pemindaian atau temuan objektif yang tercatat.',
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildAssessmentSection(SoapRecordEntity record) {
    final a = record.assessment;
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'A',
            title: 'Kesimpulan (A)',
            description: 'Kesan klinis dan kode ICD-10',
            icon: Icons.analytics_rounded,
            color: AppColors.triageGreen,
          ),
          SoapEditButton(
            section: 'assessment',
            edited: record.editedSections.contains('assessment'),
            onPressed: () => editSoapAssessment(context, _edit, record),
          ),
          if (a.primaryDiagnoses.isNotEmpty) ...[
            Text(
              'Diagnosis primer:',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            ...a.primaryDiagnoses.map(
              (diagnosis) => Text(
                '• $diagnosis',
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textMain,
                ),
              ),
            ),
            const SizedBox(height: 6),
          ],
          if (a.clinicalImpression.trim().isNotEmpty)
            Text(
              'Kesan klinis: ${a.clinicalImpression.trim()}',
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
                fontWeight: FontWeight.w600,
              ),
            ),
          if (a.icd10Codes.isNotEmpty) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 6,
              runSpacing: 4,
              children: a.icd10Codes.map((code) {
                return Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: highContrast
                        ? Colors.white
                        : AppColors.triageGreen.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.triageGreen.withValues(alpha: 0.5),
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                  child: Text(
                    'ICD-10: $code',
                    style: TextStyle(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.triageGreen,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                );
              }).toList(),
            ),
          ],
          if (a.primaryDiagnoses.isEmpty &&
              a.clinicalImpression.trim().isEmpty &&
              a.icd10Codes.isEmpty)
            Text(
              'Belum ada asesmen yang tercatat.',
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
          const SizedBox(height: 8),
          Text(
            'Disusun AI dari isi catatan, perlu konfirmasi dokter.',
            style: AppTypography.caption,
          ),
          const SizedBox(height: 6),
          SoapRegenerateButton(controller: _edit, recordId: record.recordId),
        ],
      ),
    );
  }

  Widget _buildPlanSection(SoapRecordEntity record) {
    final p = record.plan;
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'P',
            title: 'Rencana',
            description: 'Tindakan dan tindak lanjut',
            icon: Icons.medical_services_rounded,
            color: AppColors.sky500,
          ),
          SoapEditButton(
            section: 'plan',
            edited: record.editedSections.contains('plan'),
            onPressed: () => editSoapPlan(context, _edit, record),
          ),
          const SizedBox(height: 8),
          if (p.referralRecommendation.trim().isNotEmpty)
            Text(
              'Rekomendasi Rujukan: ${p.referralRecommendation.trim()}',
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
              ),
            ),
          if (p.nearestReferralFacility?.trim().isNotEmpty == true) ...[
            const SizedBox(height: 4),
            Text(
              'Fasilitas Rujukan Terdekat: ${p.nearestReferralFacility!.trim()}',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.sky500,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
          if (p.firstAidAction.trim().isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              'Tindakan pertolongan pertama:',
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 3),
            Text(
              p.firstAidAction.trim(),
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
              ),
            ),
          ],
          if (p.suggestedMedications.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              'Panduan Obat Terverifikasi BPOM:',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            ...p.suggestedMedications.map(
              (m) => Text(
                '• $m',
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textMain,
                ),
              ),
            ),
          ],
          if (p.referralRecommendation.trim().isEmpty &&
              (p.nearestReferralFacility?.trim().isNotEmpty != true) &&
              p.firstAidAction.trim().isEmpty &&
              p.suggestedMedications.isEmpty)
            Text(
              'Belum ada rencana tindak lanjut yang tercatat.',
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
        ],
      ),
    );
  }
}
