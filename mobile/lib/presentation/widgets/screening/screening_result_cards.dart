import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/screening_entities.dart';

const _cardLine = Color(0xFFD8E6EE);

/// Hero hasil wawancara: pita warna sesuai tingkat risiko, judul, ringkasan, skor.
class ScreeningRiskHero extends StatelessWidget {
  const ScreeningRiskHero({
    super.key,
    required this.evaluation,
    required this.moduleTitle,
    required this.color,
    required this.icon,
    required this.label,
  });

  final ScreeningEvaluationEntity evaluation;
  final String moduleTitle;
  final Color color;
  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final tone = highContrast ? AppColors.textMain : color;
    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: tone.withValues(alpha: 0.3)),
        boxShadow: [
          BoxShadow(
            color: tone.withValues(alpha: 0.08),
            blurRadius: 18,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(width: 6, color: tone),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(icon, color: tone, size: 28),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            moduleTitle,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.textMuted,
                            ),
                          ),
                        ),
                        _chip(tone),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Text(
                      evaluation.title,
                      style: AppTypography.titleLarge.copyWith(
                        fontSize: 19,
                        fontWeight: FontWeight.w800,
                        height: 1.25,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      evaluation.summary,
                      style: AppTypography.bodyMedium.copyWith(
                        color: AppColors.textBody,
                        height: 1.5,
                      ),
                    ),
                    const SizedBox(height: 14),
                    Divider(height: 1, color: tone.withValues(alpha: 0.2)),
                    const SizedBox(height: 10),
                    _scoreRow(tone),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _chip(Color tone) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
    decoration: BoxDecoration(
      color: tone,
      borderRadius: BorderRadius.circular(999),
    ),
    child: Text(
      label,
      style: const TextStyle(
        color: Colors.white,
        fontWeight: FontWeight.w800,
        fontSize: 11.5,
        letterSpacing: 0.3,
      ),
    ),
  );

  Widget _scoreRow(Color tone) => Wrap(
    spacing: 16,
    runSpacing: 4,
    crossAxisAlignment: WrapCrossAlignment.center,
    children: [
      RichText(
        text: TextSpan(
          style: AppTypography.bodySmall.copyWith(
            color: AppColors.textMain,
            fontWeight: FontWeight.w700,
          ),
          children: [
            const TextSpan(text: 'Skor Risiko: '),
            TextSpan(
              text: '${evaluation.score}',
              style: TextStyle(
                color: tone,
                fontSize: 22,
                fontWeight: FontWeight.w900,
              ),
            ),
          ],
        ),
      ),
      Text(
        'Dihitung otomatis dari jawaban Anda (bukan oleh AI)',
        style: AppTypography.caption.copyWith(color: AppColors.textMuted),
      ),
    ],
  );
}

BoxDecoration _cardDecoration() => BoxDecoration(
  color: Colors.white,
  borderRadius: BorderRadius.circular(20),
  border: Border.all(color: _cardLine),
  boxShadow: [
    BoxShadow(
      color: AppColors.navy700.withValues(alpha: 0.04),
      blurRadius: 16,
      offset: const Offset(0, 6),
    ),
  ],
);

Widget _cardTitle(String text, IconData icon) => Row(
  children: [
    Icon(icon, color: AppColors.navy700, size: 20),
    const SizedBox(width: 8),
    Expanded(
      child: Text(
        text,
        style: AppTypography.titleLarge.copyWith(
          fontSize: 15,
          fontWeight: FontWeight.w800,
        ),
      ),
    ),
  ],
);

/// Alasan risiko: tanda bahaya diberi pita merah, aturan lain berupa baris dengan poin.
class ScreeningReasonsCard extends StatelessWidget {
  const ScreeningReasonsCard({super.key, required this.evaluation});

  final ScreeningEvaluationEntity evaluation;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _cardTitle(
            'Mengapa risiko ini terdeteksi?',
            Icons.fact_check_outlined,
          ),
          const SizedBox(height: 12),
          for (final rule in evaluation.triggeredRules) _rule(rule),
        ],
      ),
    );
  }

  Widget _rule(ScreeningTriggeredRuleEntity rule) {
    final flagged = rule.redFlag;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: flagged ? const Color(0xFFFFF1F2) : const Color(0xFFFBFDFE),
        borderRadius: BorderRadius.circular(12),
        border: Border(
          left: BorderSide(
            color: flagged ? AppColors.rose600 : AppColors.sky500,
            width: 4,
          ),
          top: const BorderSide(color: _cardLine),
          right: const BorderSide(color: _cardLine),
          bottom: const BorderSide(color: _cardLine),
        ),
      ),
      child: Text(
        rule.explanation,
        style: TextStyle(
          fontSize: 13,
          height: 1.4,
          fontWeight: flagged ? FontWeight.w800 : FontWeight.w500,
          color: flagged ? AppColors.rose600 : AppColors.textMain,
        ),
      ),
    );
  }
}

/// Langkah selanjutnya: daftar bernomor dengan lencana biru brand.
class ScreeningNextStepsCard extends StatelessWidget {
  const ScreeningNextStepsCard({super.key, required this.evaluation});

  final ScreeningEvaluationEntity evaluation;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _cardTitle(
            'Langkah yang Disarankan',
            Icons.playlist_add_check_rounded,
          ),
          const SizedBox(height: 12),
          for (var i = 0; i < evaluation.nextSteps.length; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 24,
                    height: 24,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(
                      color: AppColors.navy700,
                      shape: BoxShape.circle,
                    ),
                    child: Text(
                      '${i + 1}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 12,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      evaluation.nextSteps[i],
                      style: const TextStyle(fontSize: 13, height: 1.45),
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
