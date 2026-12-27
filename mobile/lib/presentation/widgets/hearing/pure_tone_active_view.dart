import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';

/// Layar tes nada yang sedang berjalan (setara pure-tone-active-view.tsx).
class PureToneActiveView extends StatelessWidget {
  final String ear; // right | left
  final bool retest;
  final int freqIndex;
  final int totalFrequencies;
  final double progress;
  final bool playingTone;
  final bool promptPlayed;
  final VoidCallback onPlay;
  final ValueChanged<bool> onAnswer;

  const PureToneActiveView({
    super.key,
    required this.ear,
    required this.retest,
    required this.freqIndex,
    required this.totalFrequencies,
    required this.progress,
    required this.playingTone,
    required this.promptPlayed,
    required this.onPlay,
    required this.onAnswer,
  });

  String get _stepLabel {
    final name = ear == 'right' ? 'telinga kanan' : 'telinga kiri';
    return retest
        ? 'Pengulangan 1000 Hz · $name'
        : '${name[0].toUpperCase()}${name.substring(1)}';
  }

  bool get _canAnswer => promptPlayed && !playingTone;

  String get _answerHint => !promptPlayed
      ? 'Putar nada dulu (langkah 1). Setelah itu tombol jawaban aktif.'
      : playingTone
      ? 'Dengarkan sampai nada selesai…'
      : 'Nada sudah diputar. Pilih jawaban Anda. Boleh putar ulang bila perlu.';

  @override
  Widget build(BuildContext context) {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(_stepLabel, style: AppTypography.titleMedium),
              ),
              Text(
                retest
                    ? 'Hampir selesai'
                    : 'Nada ${freqIndex + 1} dari $totalFrequencies',
                style: AppTypography.caption.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 7,
              backgroundColor: AppColors.sky100,
              valueColor: const AlwaysStoppedAnimation<Color>(AppColors.sky600),
            ),
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.symmetric(vertical: 32, horizontal: 16),
            decoration: BoxDecoration(
              color: AppColors.surfaceOff,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.sky200),
            ),
            child: Column(
              children: [
                Text(
                  '1. Tekan tombol, lalu dengarkan baik-baik',
                  style: AppTypography.bodyMedium.copyWith(
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),
                FilledButton.icon(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(60),
                    textStyle: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  onPressed: playingTone ? null : onPlay,
                  icon: Icon(
                    playingTone
                        ? Icons.volume_up_rounded
                        : Icons.play_arrow_rounded,
                  ),
                  label: Text(
                    playingTone
                        ? 'Sedang memutar…'
                        : (promptPlayed ? 'Putar Ulang Nada' : 'Putar Nada'),
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Bunyi bisa sangat pelan atau bahkan hening. Boleh diputar ulang sebelum menjawab.',
                  style: AppTypography.caption,
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text(
            '2. Apakah Anda mendengar bunyi?',
            style: AppTypography.bodyMedium.copyWith(
              fontWeight: FontWeight.w700,
              color: _canAnswer ? null : Colors.black38,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(60),
                    textStyle: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  onPressed: _canAnswer ? () => onAnswer(false) : null,
                  icon: const Icon(Icons.volume_off_rounded, size: 18),
                  label: const Text('Tidak Terdengar'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(60),
                    textStyle: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  onPressed: _canAnswer ? () => onAnswer(true) : null,
                  icon: const Icon(Icons.hearing_rounded, size: 18),
                  label: const Text('Terdengar'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            _answerHint,
            style: AppTypography.caption,
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}
