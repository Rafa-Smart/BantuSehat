import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

/// Warna dan gaya bersama untuk kartu-kartu beranda pasien.
const dashboardBlue = AppColors.sky600;
const dashboardInk = AppColors.navy800;
const dashboardMuted = AppColors.textMuted;
const dashboardBorder = AppColors.surfaceLine;

/// Penanda "belum diminum dan sudah lewat jam" (kuning).
const dashboardOverdueText = Color(0xff8a5a00);
const dashboardOverdueBackground = Color(0xfffff6dc);
const dashboardOverdueBorder = Color(0xfff2d27a);

const dashboardDays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const dashboardFullDays = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
];
const dashboardMonths = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

String dashboardDate(DateTime value) =>
    '${value.day} ${dashboardMonths[value.month - 1]}';

/// Kartu putih beregaris tipis yang dipakai di seluruh beranda.
Widget dashboardPanel(
  Widget child, {
  EdgeInsets padding = const EdgeInsets.all(16),
}) => Container(
  padding: padding,
  decoration: BoxDecoration(
    color: Colors.white,
    border: Border.all(color: dashboardBorder),
    borderRadius: BorderRadius.circular(14),
  ),
  child: child,
);

/// Judul bagian dengan tautan kecil di kanan (mis. "Semua").
class DashboardSectionTitle extends StatelessWidget {
  const DashboardSectionTitle({
    super.key,
    required this.title,
    this.onSeeAll,
    this.seeAllLabel = 'Semua',
  });

  final String title;
  final VoidCallback? onSeeAll;
  final String seeAllLabel;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Text(
          title,
          style: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w800,
            color: dashboardInk,
          ),
        ),
      ),
      if (onSeeAll != null)
        TextButton(
          onPressed: onSeeAll,
          child: Text(
            seeAllLabel,
            style: const TextStyle(
              color: dashboardBlue,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
    ],
  );
}
