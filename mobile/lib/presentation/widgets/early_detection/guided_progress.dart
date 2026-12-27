import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/early_detection/guided_steps.dart';

/// Penanda langkah: panduan, sisi kanan, sisi kiri, hasil. Langkah yang sudah selesai bercentang.
class GuidedProgress extends StatelessWidget {
  const GuidedProgress({super.key, required this.kind, required this.phase});

  final GuidedKind kind;
  final GuidedPhase phase;

  @override
  Widget build(BuildContext context) {
    final at = progressIndex(phase);
    final labels = progressLabels(kind);
    return Row(
      children: [
        for (var i = 0; i < labels.length; i++) ...[
          if (i > 0) const SizedBox(width: 6),
          Expanded(
            child: Container(
              padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 4),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: i < at
                    ? AppColors.triageGreen
                    : i == at
                    ? AppColors.navy800
                    : const Color(0xFFF1F5F9),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                '${i < at ? '✓ ' : ''}${labels[i]}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  color: i <= at ? Colors.white : const Color(0xFF64748B),
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}
