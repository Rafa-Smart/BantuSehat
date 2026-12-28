part of 'soap_rme_screen.dart';

extension _SoapRmeCards on _SoapRmeScreenState {
  Widget _buildPatientCard(PatientProfileEntity patient) {
    final highContrast = MediaQuery.highContrastOf(context);
    final ink = highContrast ? AppColors.textMain : AppColors.navy800;
    final muted = highContrast ? AppColors.textMain : AppColors.textMuted;
    final age = patient.ageYears == null
        ? 'Belum tercatat'
        : '${patient.ageYears} tahun';
    return FrostedGlassCard(
      enableDoubleBezel: !highContrast,
      radius: 24,
      borderColor: highContrast ? AppColors.textMain : AppColors.surfaceLine,
      borderWidth: highContrast ? 1.5 : 1,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _avatarUrl != null && _avatarUrl!.isNotEmpty
                  ? CommunityAvatar(
                      name: patient.fullName,
                      avatarUrl: _avatarUrl,
                      size: 52,
                      background: AppColors.sky100,
                      foreground: AppColors.navy700,
                    )
                  : Container(
                      width: 52,
                      height: 52,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: AppColors.sky100,
                        borderRadius: BorderRadius.circular(17),
                      ),
                      child: Text(
                        _patientInitials(patient.fullName),
                        style: const TextStyle(
                          color: AppColors.navy700,
                          fontSize: 18,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        'Identitas pasien',
                        style: TextStyle(
                          color: muted,
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      patient.fullName,
                      style: AppTypography.heading2.copyWith(
                        fontSize: 20,
                        color: ink,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Container(
            decoration: BoxDecoration(
              color: AppColors.surfaceOff,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.surfaceLine),
            ),
            child: Column(
              children: [
                _identityFact(
                  'Nomor Induk (NIK)',
                  patient.maskedNik,
                  ink: ink,
                  muted: muted,
                  mono: true,
                  note: 'NIK ditampilkan tersamarkan',
                ),
                _identityFact('Usia Pasien', age, ink: ink, muted: muted),
                _identityFact(
                  'Jenis Kelamin',
                  _genderLabel(patient.gender),
                  ink: ink,
                  muted: muted,
                  last: true,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  String _patientInitials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
    if (parts.isEmpty) return '?';
    final list = parts.toList();
    final text = list.length > 1
        ? '${list[0][0]}${list[1][0]}'
        : list[0].substring(0, list[0].length < 2 ? 1 : 2);
    return text.toUpperCase();
  }

  String _genderLabel(String gender) {
    switch (gender.toLowerCase()) {
      case 'male':
        return 'Laki-laki';
      case 'female':
        return 'Perempuan';
      default:
        return gender;
    }
  }

  Widget _identityFact(
    String label,
    String value, {
    required Color ink,
    required Color muted,
    bool mono = false,
    bool last = false,
    String? note,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        border: last
            ? null
            : const Border(bottom: BorderSide(color: AppColors.surfaceLine)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              color: muted,
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            value,
            style: TextStyle(
              color: ink,
              fontSize: 16,
              fontWeight: FontWeight.w800,
              fontFamily: mono ? 'monospace' : null,
              letterSpacing: mono ? 0.6 : null,
            ),
          ),
          if (note != null) ...[
            const SizedBox(height: 3),
            Row(
              children: [
                Icon(Icons.lock_outline_rounded, size: 12, color: muted),
                const SizedBox(width: 4),
                Text(note, style: TextStyle(color: muted, fontSize: 11.5)),
              ],
            ),
          ],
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
