import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

/// Tombol urutan komentar: ketuk untuk memilih Terbaik/Terbaru lewat menu kecil.
class CommentSortMenu extends StatelessWidget {
  const CommentSortMenu({
    super.key,
    required this.sort,
    required this.onChanged,
  });

  /// 'best' atau 'new'.
  final String sort;
  final ValueChanged<String> onChanged;

  static const _options = [
    ('best', 'Terbaik', Icons.auto_awesome_outlined),
    ('new', 'Terbaru', Icons.schedule_rounded),
  ];

  @override
  Widget build(BuildContext context) {
    final current = _options.firstWhere(
      (o) => o.$1 == sort,
      orElse: () => _options.first,
    );
    return PopupMenuButton<String>(
      key: const Key('comment-sort'),
      tooltip: 'Urutkan komentar',
      position: PopupMenuPosition.under,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      onSelected: (value) {
        if (value != sort) onChanged(value);
      },
      itemBuilder: (_) => [
        for (final option in _options)
          PopupMenuItem(
            value: option.$1,
            child: Row(
              children: [
                Icon(option.$3, size: 19, color: AppColors.navy800),
                const SizedBox(width: 10),
                Expanded(child: Text(option.$2)),
                if (option.$1 == sort)
                  const Icon(Icons.check_rounded, size: 18),
              ],
            ),
          ),
      ],
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.surfacePure,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.sky200),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(current.$3, size: 17, color: AppColors.navy800),
              const SizedBox(width: 6),
              Text(
                current.$2,
                style: const TextStyle(
                  fontWeight: FontWeight.w800,
                  color: AppColors.navy800,
                ),
              ),
              const Icon(
                Icons.arrow_drop_down_rounded,
                color: AppColors.navy800,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
