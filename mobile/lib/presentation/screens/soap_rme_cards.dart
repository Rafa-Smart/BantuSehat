part of 'soap_rme_screen.dart';

extension _SoapRmeCards on _SoapRmeScreenState {
  Widget _buildPatientCard(PatientProfileEntity patient) =>
      SoapPatientCard(patient: patient, avatarUrl: _avatarUrl);

  Widget _buildRecordNotice(SoapRecordEntity record) {
    final highContrast = MediaQuery.highContrastOf(context);
    final disclaimer = record.permenkesStandard.trim();
    final ink = highContrast ? AppColors.textMain : AppColors.navy700;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : AppColors.sky100.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.schedule_rounded, color: ink, size: 18),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  _formatCreatedAt(record.createdAt),
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.textMain,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: highContrast
                      ? Colors.white
                      : AppColors.amber500.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.amber500,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
                child: Text(
                  'Pratinjau',
                  style: AppTypography.caption.copyWith(
                    fontWeight: FontWeight.w800,
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.amber500,
                  ),
                ),
              ),
            ],
          ),
          if (disclaimer.isNotEmpty) ...[
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.info_outline_rounded, color: ink, size: 18),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    disclaimer,
                    style: AppTypography.caption.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textBody,
                      height: 1.4,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildLoadingState() {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      liveRegion: true,
      label: 'Memuat ringkasan konsultasi.',
      child: ExcludeSemantics(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 40),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                ContentSkeleton(layout: SkeletonLayout.document, count: 1),
                const SizedBox(height: 12),
                Text(
                  'Memuat ringkasan konsultasi…',
                  style: AppTypography.bodySmall.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
