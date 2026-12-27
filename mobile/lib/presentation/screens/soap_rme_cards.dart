part of 'soap_rme_screen.dart';

extension _SoapRmeCards on _SoapRmeScreenState {
  Widget _buildPatientCard(PatientProfileEntity patient) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      enableDoubleBezel: !highContrast,
      radius: 24,
      borderColor: highContrast ? AppColors.textMain : null,
      borderWidth: highContrast ? 1.5 : 1,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            header: true,
            child: Text(
              'Identitas pasien',
              style: AppTypography.eyebrow.copyWith(
                fontSize: 12,
                letterSpacing: 0.8,
                color: highContrast ? AppColors.textMain : AppColors.sky600,
              ),
            ),
          ),
          const SizedBox(height: 6),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                patient.fullName,
                style: AppTypography.heading2.copyWith(fontSize: 17),
              ),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: highContrast ? Colors.white : AppColors.sky100,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: highContrast ? AppColors.textMain : AppColors.sky200,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.lock_outline_rounded,
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.navy700,
                      size: 14,
                    ),
                    SizedBox(width: 5),
                    Text(
                      'NIK ditampilkan tersamarkan',
                      style: TextStyle(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.navy700,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 14,
            runSpacing: 6,
            children: [
              Text(
                'NIK: ${patient.maskedNik}',
                style: TextStyle(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 13,
                  fontFamily: 'monospace',
                ),
              ),
              Text(
                'Usia: ${patient.ageYears == null ? 'Belum tercatat' : '${patient.ageYears} tahun'}',
                style: TextStyle(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 13,
                ),
              ),
              Text(
                'Jenis kelamin: ${patient.gender}',
                style: TextStyle(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 13,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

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

  Widget _buildIntegrityHashCard(SoapRecordEntity record) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      padding: EdgeInsets.zero,
      backgroundColor: highContrast
          ? Colors.white
          : AppColors.surfacePure.withValues(alpha: 0.78),
      borderColor: highContrast ? AppColors.textMain : AppColors.sky200,
      borderWidth: highContrast ? 1.5 : 1,
      child: ExpansionTile(
        leading: Icon(
          Icons.fingerprint_rounded,
          color: highContrast ? AppColors.navy800 : AppColors.sky500,
          size: 25,
        ),
        title: Text(
          'Cek keaslian dokumen',
          style: AppTypography.titleMedium.copyWith(fontSize: 14),
        ),
        subtitle: Text(
          'Kode SHA-256 untuk memeriksa keutuhan isi catatan.',
          style: AppTypography.caption.copyWith(
            color: highContrast ? AppColors.textMain : AppColors.textMuted,
          ),
        ),
        tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 12, 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        collapsedShape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
        ),
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: SelectableText(
                  record.digitalSignatureSha256,
                  style: const TextStyle(
                    color: AppColors.navy800,
                    fontSize: 12,
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.w600,
                    height: 1.5,
                  ),
                ),
              ),
              IconButton(
                tooltip: 'Salin kode keaslian',
                icon: Icon(
                  Icons.copy_rounded,
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  size: 18,
                ),
                onPressed: () async {
                  await _copyToClipboard(
                    record.digitalSignatureSha256,
                    'Hash SHA-256',
                  );
                },
              ),
            ],
          ),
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
