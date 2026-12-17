import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';

class SkeletonRefresh extends StatefulWidget {
  const SkeletonRefresh({
    super.key,
    required this.onRefresh,
    required this.child,
  });

  final Future<void> Function() onRefresh;
  final Widget child;

  @override
  State<SkeletonRefresh> createState() => _SkeletonRefreshState();
}

class _SkeletonRefreshState extends State<SkeletonRefresh> {
  bool _refreshing = false;

  Future<void> _refresh() async {
    setState(() => _refreshing = true);
    try {
      await widget.onRefresh();
    } finally {
      if (mounted) setState(() => _refreshing = false);
    }
  }

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      RefreshIndicator.noSpinner(onRefresh: _refresh, child: widget.child),
      if (_refreshing)
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          child: IgnorePointer(
            child: Semantics(
              label: 'Memperbarui konten',
              liveRegion: true,
              child: SizedBox(
                height: 2,
                child: ColoredBox(color: AppColors.sky500),
              ),
            ),
          ),
        ),
    ],
  );
}
