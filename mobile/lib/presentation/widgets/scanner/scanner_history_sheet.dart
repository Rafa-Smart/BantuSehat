import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/widgets/loading/network_image_skeleton.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../core/widgets/glass_segmented_control.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/entities/scanner_history_entity.dart';
import '../../state/healty_app_state.dart';

Future<void> showScannerHistorySheet(
  BuildContext context,
  HealtyAppState appState, {
  int initialTab = 0,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: AppColors.surfaceOff,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (ctx) => _ScannerHistorySheetBody(
      appState: appState,
      initialTab: initialTab == 1 ? 1 : 0,
    ),
  );
}

class _ScannerHistorySheetBody extends StatefulWidget {
  final HealtyAppState appState;
  final int initialTab;

  const _ScannerHistorySheetBody({
    required this.appState,
    required this.initialTab,
  });

  @override
  State<_ScannerHistorySheetBody> createState() =>
      _ScannerHistorySheetBodyState();
}

class _ScannerHistorySheetBodyState extends State<_ScannerHistorySheetBody> {
  late int _tab; // 0: DermaScan, 1: WoundScan
  List<SkinScanHistoryItem> _skin = const [];
  List<WoundScanHistoryItem> _wound = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _tab = widget.initialTab;
    unawaited(_load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        widget.appState.fetchSkinScanHistory(),
        widget.appState.fetchWoundScanHistory(),
      ]);
      if (!mounted) return;
      setState(() {
        _skin = results[0] as List<SkinScanHistoryItem>;
        _wound = results[1] as List<WoundScanHistoryItem>;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Riwayat pindai belum dapat dimuat: $e';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.72,
      minChildSize: 0.45,
      maxChildSize: 0.92,
      builder: (context, scrollCtrl) => Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 14, 10),
            child: Row(
              children: [
                const Icon(Icons.history_rounded, color: AppColors.navy800),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Riwayat DermaScan & WoundScan',
                    style: AppTypography.titleLarge,
                  ),
                ),
                IconButton(
                  tooltip: 'Muat ulang',
                  onPressed: _load,
                  icon: const Icon(Icons.refresh_rounded),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: GlassSegmentedControl(
              items: [
                (
                  label: 'Kulit (${_skin.length})',
                  icon: Icons.face_retouching_natural_outlined,
                ),
                (
                  label: 'Luka (${_wound.length})',
                  icon: Icons.healing_outlined,
                ),
              ],
              selectedIndex: _tab,
              onChanged: (idx) => setState(() => _tab = idx),
            ),
          ),
          const SizedBox(height: 10),
          Expanded(
            child: _loading
                ? const Center(child: ContentSkeleton(count: 2))
                : _error != null
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: Text(
                        _error!,
                        style: AppTypography.bodySmall.copyWith(
                          color: AppColors.triageRed,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                  )
                : _tab == 0
                ? _buildSkinList(scrollCtrl)
                : _buildWoundList(scrollCtrl),
          ),
        ],
      ),
    );
  }

  Widget _buildSkinList(ScrollController ctrl) {
    if (_skin.isEmpty) {
      return Center(
        child: Text(
          'Belum ada riwayat DermaScan tersimpan.',
          style: AppTypography.bodyMedium,
        ),
      );
    }
    return ListView.builder(
      controller: ctrl,
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      itemCount: _skin.length,
      itemBuilder: (_, idx) {
        final item = _skin[idx];
        return Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: FrostedGlassCard(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                if (item.imageUrl != null && item.imageUrl!.isNotEmpty)
                  ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: NetworkImageSkeleton(
                      url: item.imageUrl!,
                      width: 56,
                      height: 56,
                      errorBuilder: (_, _, _) => const SizedBox(
                        width: 56,
                        height: 56,
                        child: Icon(Icons.image_not_supported_outlined),
                      ),
                    ),
                  )
                else
                  const CircleAvatar(
                    backgroundColor: AppColors.sky100,
                    child: Icon(
                      Icons.fingerprint_rounded,
                      color: AppColors.navy800,
                    ),
                  ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        item.predictedClass,
                        style: AppTypography.titleMedium,
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Risiko: ${item.riskLevel} · Keyakinan ${(item.confidence * 100).toStringAsFixed(0)}%',
                        style: AppTypography.caption,
                      ),
                      if (item.createdAt != null)
                        Text(
                          formatRelativeTimeId(item.createdAt!),
                          style: AppTypography.caption,
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildWoundList(ScrollController ctrl) {
    if (_wound.isEmpty) {
      return Center(
        child: Text(
          'Belum ada riwayat WoundScan tersimpan.',
          style: AppTypography.bodyMedium,
        ),
      );
    }
    return ListView.builder(
      controller: ctrl,
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      itemCount: _wound.length,
      itemBuilder: (_, idx) {
        final item = _wound[idx];
        return Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: FrostedGlassCard(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                if (item.imageUrl != null && item.imageUrl!.isNotEmpty)
                  ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: NetworkImageSkeleton(
                      url: item.imageUrl!,
                      width: 56,
                      height: 56,
                      errorBuilder: (_, _, _) => const SizedBox(
                        width: 56,
                        height: 56,
                        child: Icon(Icons.image_not_supported_outlined),
                      ),
                    ),
                  )
                else
                  const CircleAvatar(
                    backgroundColor: AppColors.sky100,
                    child: Icon(
                      Icons.healing_outlined,
                      color: AppColors.navy800,
                    ),
                  ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(item.woundType, style: AppTypography.titleMedium),
                      const SizedBox(height: 2),
                      Text(
                        'Tanda infeksi: ${item.infectionSigns ? 'Ada' : 'Tidak'}${item.emergencyLevel != null ? ' · Urgensi: ${item.emergencyLevel}' : ''}',
                        style: AppTypography.caption,
                      ),
                      if (item.clinicalSummary != null &&
                          item.clinicalSummary!.isNotEmpty)
                        Text(
                          item.clinicalSummary!,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.bodySmall,
                        ),
                      if (item.createdAt != null)
                        Text(
                          formatRelativeTimeId(item.createdAt!),
                          style: AppTypography.caption,
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
