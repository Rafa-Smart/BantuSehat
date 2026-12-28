part of 'soap_rme_screen.dart';

extension _SoapRmeCards on _SoapRmeScreenState {
  Widget _buildPatientCard(PatientProfileEntity patient) =>
      SoapPatientCard(patient: patient, avatarUrl: _avatarUrl);

  Widget _buildRecordNotice(SoapRecordEntity record) {
    final highContrast = MediaQuery.highContrastOf(context);
    final disclaimer = record.permenkesStandard.trim();
    return FrostedGlassCard(
      backgroundColor: highContrast
          ? Colors.white
          : AppColors.sky100.withValues(alpha: 0.8),
      borderColor: highContrast ? AppColors.textMain : AppColors.sky200,
      borderWidth: highContrast ? 1.5 : 1,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: highContrast
                  ? Colors.white
                  : AppColors.amber500.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(
                color: highContrast ? AppColors.textMain : AppColors.amber500,
                width: highContrast ? 1.5 : 1,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.auto_awesome_outlined,
                  size: 15,
                  color: highContrast ? AppColors.textMain : AppColors.amber500,
                ),
                const SizedBox(width: 6),
                Text(
                  'PRATINJAU CATATAN',
                  style: AppTypography.caption.copyWith(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.45,
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.amber500,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Icon(
                Icons.schedule_rounded,
                color: highContrast ? AppColors.textMain : AppColors.navy700,
                size: 18,
              ),
              const SizedBox(width: 8),
              Text(
                'Dibuat (waktu lokal)',
                style: AppTypography.caption.copyWith(
                  color: highContrast ? AppColors.textMain : AppColors.navy700,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 3),
          Text(
            _formatCreatedAt(record.createdAt),
            style: AppTypography.bodyMedium.copyWith(
              color: AppColors.textMain,
              fontWeight: FontWeight.w600,
            ),
          ),
          if (disclaimer.isNotEmpty) ...[
            const SizedBox(height: 12),
            Divider(
              height: 1,
              color: highContrast ? AppColors.textMain : AppColors.sky200,
            ),
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  Icons.info_outline_rounded,
                  color: highContrast ? AppColors.textMain : AppColors.navy700,
                  size: 18,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    disclaimer,
                    style: AppTypography.bodySmall.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textBody,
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
