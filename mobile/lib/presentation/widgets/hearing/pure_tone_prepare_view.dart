import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';

/// Persiapan tes nada: cek kiri-kanan, dua pernyataan, tombol mulai (setara pure-tone-prepare-view.tsx).
class PureTonePrepareView extends StatelessWidget {
  final bool playingTone;
  final String stereoCheck;
  final bool headphoneConfirmed;
  final bool quietRoomConfirmed;
  final VoidCallback onPlayStereoCheck;
  final ValueChanged<String> onStereoChanged;
  final ValueChanged<bool> onHeadphoneChanged;
  final ValueChanged<bool> onQuietChanged;
  final VoidCallback onStart;

  const PureTonePrepareView({
    super.key,
    required this.playingTone,
    required this.stereoCheck,
    required this.headphoneConfirmed,
    required this.quietRoomConfirmed,
    required this.onPlayStereoCheck,
    required this.onStereoChanged,
    required this.onHeadphoneChanged,
    required this.onQuietChanged,
    required this.onStart,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Siapkan Dulu Sebelum Mulai',
                style: AppTypography.titleMedium,
              ),
              const SizedBox(height: 6),
              Text(
                'Anda akan mendengar bunyi dari nada rendah sampai tinggi, di telinga kanan lalu kiri. '
                'Sebagian percobaan sengaja hening. Ini perkiraan awal, bukan tes pendengaran resmi dan bukan diagnosis.',
                style: AppTypography.bodyMedium,
              ),
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFFBEB),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFFDE68A)),
                ),
                child: Text(
                  'Atur volume ponsel ke sekitar 50–60% lalu jangan diubah sampai tes selesai. Lepas earphone bila terasa tidak nyaman.',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.navy800,
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Text(
                'Langkah 1. Cek earphone kiri dan kanan',
                style: AppTypography.titleMedium,
              ),
              const SizedBox(height: 6),
              OutlinedButton.icon(
                onPressed: playingTone ? null : onPlayStereoCheck,
                icon: Icon(
                  playingTone
                      ? Icons.volume_up_rounded
                      : Icons.headphones_rounded,
                ),
                label: Text(
                  playingTone
                      ? 'Memutar nada…'
                      : 'Putar nada cek (harus terdengar di kanan)',
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final (value, label) in const [
                    ('right_ok', 'Terdengar di kanan'),
                    ('reversed', 'Terdengar di kiri (tertukar)'),
                    ('both_ears', 'Di kedua telinga (mono)'),
                  ])
                    ChoiceChip(
                      label: Text(label),
                      selected: stereoCheck == value,
                      onSelected: (_) => onStereoChanged(value),
                    ),
                ],
              ),
              if (stereoCheck == 'reversed') ...[
                const SizedBox(height: 6),
                Text(
                  'Earphone Anda mungkin tertukar kiri/kanan. Tukar posisinya sebelum memulai.',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.triageYellow,
                  ),
                ),
              ],
              const Divider(height: 24),
              Text(
                'Langkah 2. Pastikan dua hal ini',
                style: AppTypography.titleMedium,
              ),
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                value: headphoneConfirmed,
                onChanged: (v) => onHeadphoneChanged(v ?? false),
                title: const Text(
                  'Saya memakai earphone/headphone kiri dan kanan dengan benar',
                ),
              ),
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                value: quietRoomConfirmed,
                onChanged: (v) => onQuietChanged(v ?? false),
                title: const Text('Saya berada di ruangan yang cukup tenang'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        FilledButton.icon(
          onPressed: (headphoneConfirmed && quietRoomConfirmed)
              ? onStart
              : null,
          icon: const Icon(Icons.hearing_rounded),
          label: const Text('Mulai Tes Telinga Kanan'),
        ),
      ],
    );
  }
}
