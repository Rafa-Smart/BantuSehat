import 'package:flutter/material.dart';

import 'dashboard_style.dart';

/// Maksimal kartu yang tampil dalam satu bagian beranda.
const dashboardSectionMaxCards = 5;

/// Bagian beranda dengan kartu horizontal yang bisa digeser (paling banyak 5 kartu).
class DashboardFeatureSection extends StatelessWidget {
  const DashboardFeatureSection({
    super.key,
    required this.title,
    required this.onSeeAll,
    required this.cards,
  });

  final String title;
  final VoidCallback onSeeAll;
  final List<Widget> cards;

  @override
  Widget build(BuildContext context) {
    final shown = cards.take(dashboardSectionMaxCards).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DashboardSectionTitle(title: title, onSeeAll: onSeeAll),
        SizedBox(
          height: _cardHeight(context),
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.only(right: 4),
            itemCount: shown.length,
            separatorBuilder: (_, _) => const SizedBox(width: 10),
            itemBuilder: (_, index) =>
                SizedBox(width: 150, child: shown[index]),
          ),
        ),
      ],
    );
  }

  /// Tinggi kartu ikut skala teks agar isi tidak terpotong.
  double _cardHeight(BuildContext context) {
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    return 180 + (textScale - 1).clamp(0, 3) * 160;
  }
}
