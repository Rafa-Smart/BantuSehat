import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/glass_backdrop.dart';
import '../../../core/widgets/loading/skeleton_refresh.dart';
import '../healty_app_bar.dart';

/// Kerangka layar menu dokter: judul, aksi appbar, dan daftar yang bisa ditarik untuk memuat ulang.
class DoctorWorkspaceScaffold extends StatelessWidget {
  final String title;
  final List<Widget> actions;
  final Future<void> Function() onRefresh;
  final List<Widget> children;

  const DoctorWorkspaceScaffold({
    super.key,
    required this.title,
    required this.onRefresh,
    required this.children,
    this.actions = const [],
  });

  @override
  Widget build(BuildContext context) {
    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: HealtyAppBar(
          showSos: false,
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: Text(title, style: AppTypography.titleLarge),
          actions: actions,
        ),
        body: SkeletonRefresh(
          onRefresh: onRefresh,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: children,
          ),
        ),
      ),
    );
  }
}

/// Pemberitahuan singkat di bawah layar (sukses atau galat dari aksi dokter).
void showDoctorNotice(BuildContext context, String message) {
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
}
