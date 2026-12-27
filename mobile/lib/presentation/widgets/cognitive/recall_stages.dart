import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import 'cognitive_test_card.dart';

/// Langkah 1: kata yang harus dihafal, satu kartu besar per kata.
class RecallWordsStage extends StatelessWidget {
  const RecallWordsStage({super.key, required this.words});

  final List<String> words;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 10,
      runSpacing: 10,
      children: [
        for (var i = 0; i < words.length; i++)
          Container(
            width: 150,
            padding: const EdgeInsets.symmetric(vertical: 18, horizontal: 12),
            decoration: BoxDecoration(
              color: AppColors.sky100,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: AppColors.sky200),
            ),
            child: Column(
              children: [
                Text(
                  'Kata ${i + 1}',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.sky600,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  words[i],
                  style: const TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navy800,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// Langkah 2: soal hitung pengalih dengan tiga pilihan jawaban.
class RecallMathStage extends StatelessWidget {
  const RecallMathStage({
    super.key,
    required this.index,
    required this.total,
    required this.prompt,
    required this.choices,
    this.chosen,
    this.correct,
    this.onPick,
  });

  final int index;
  final int total;
  final String prompt;
  final List<int> choices;
  final int? chosen;
  final bool? correct;
  final void Function(int choice)? onPick;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Soal pengalih ${index + 1} dari $total',
          textAlign: TextAlign.center,
          style: AppTypography.caption.copyWith(fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.symmetric(vertical: 26),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: AppColors.sky200),
          ),
          child: Text(
            prompt,
            style: const TextStyle(
              fontSize: 34,
              fontWeight: FontWeight.w800,
              color: AppColors.navy800,
            ),
          ),
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 12,
          runSpacing: 10,
          alignment: WrapAlignment.center,
          children: [for (final c in choices) _choice(c)],
        ),
      ],
    );
  }

  Widget _choice(int c) {
    final picked = chosen == c;
    final tone = answerTone(picked ? correct : null);
    return SizedBox(
      width: 92,
      child: OutlinedButton(
        onPressed: onPick == null ? null : () => onPick!(c),
        style: OutlinedButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 16),
          backgroundColor: tone.fill,
          side: BorderSide(color: tone.border, width: picked ? 2.5 : 1.5),
          disabledForegroundColor: tone.text,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
        ),
        child: Text('$c', style: AppTypography.titleLarge),
      ),
    );
  }
}

/// Langkah 3: kata yang diingat sendiri, lalu memilih kembali dari daftar.
class RecallAnswerStage extends StatelessWidget {
  const RecallAnswerStage({
    super.key,
    required this.pool,
    required this.picked,
    this.controller,
    this.freeText = '',
    this.onToggle,
  });

  final List<String> pool;
  final List<String> picked;

  /// Kolom ketik hidup (tes langsung); bila null memakai [freeText] hanya-baca (putar ulang).
  final TextEditingController? controller;
  final String freeText;
  final void Function(String word)? onToggle;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'A. Tulis kata yang Anda ingat (boleh dikosongkan)',
          style: AppTypography.titleMedium,
        ),
        const SizedBox(height: 8),
        controller != null
            ? TextField(controller: controller, decoration: _decoration)
            : InputDecorator(
                decoration: _decoration,
                child: Text(
                  freeText.isEmpty ? 'Contoh: meja, melati, sepeda' : freeText,
                  style: TextStyle(
                    color: freeText.isEmpty
                        ? AppColors.textMuted
                        : AppColors.navy800,
                  ),
                ),
              ),
        const SizedBox(height: 18),
        Text(
          'B. Pilih 5 kata yang tadi ditampilkan',
          style: AppTypography.titleMedium,
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final w in pool)
              FilterChip(
                label: Text(w, style: const TextStyle(fontSize: 15)),
                selected: picked.contains(w),
                showCheckmark: false,
                selectedColor: AppColors.sky600,
                labelStyle: TextStyle(
                  color: picked.contains(w) ? Colors.white : AppColors.navy800,
                  fontWeight: FontWeight.w600,
                ),
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
                onSelected: onToggle == null ? null : (_) => onToggle!(w),
              ),
          ],
        ),
      ],
    );
  }

  static const _decoration = InputDecoration(
    hintText: 'Contoh: meja, melati, sepeda',
    border: OutlineInputBorder(),
  );
}
