import 'package:flutter/material.dart';

import 'app_skeleton.dart';

/// Bayangan percakapan: bubble kiri (AI, ada avatar) dan kanan (pengguna).
/// Bentuknya meniru bubble asli agar layout tidak melompat saat data tiba.
class ChatConversationSkeleton extends StatelessWidget {
  const ChatConversationSkeleton({super.key, this.turns = 3});

  final int turns;

  @override
  Widget build(BuildContext context) => Semantics(
    label: 'Memuat percakapan',
    liveRegion: true,
    child: ExcludeSemantics(
      child: Column(
        children: [
          for (var i = 0; i < turns; i++) ...[
            const _AiTurn(),
            const SizedBox(height: 18),
            const _UserTurn(),
            const SizedBox(height: 18),
          ],
        ],
      ),
    ),
  );
}

class _AiTurn extends StatelessWidget {
  const _AiTurn();

  @override
  Widget build(BuildContext context) => const Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      SkeletonBlock(width: 28, height: 28, radius: 14),
      SizedBox(width: 10),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SkeletonBlock(height: 12, width: 220),
            SizedBox(height: 8),
            SkeletonBlock(height: 12),
            SizedBox(height: 8),
            SkeletonBlock(height: 12, width: 260),
          ],
        ),
      ),
    ],
  );
}

class _UserTurn extends StatelessWidget {
  const _UserTurn();

  @override
  Widget build(BuildContext context) => const Align(
    alignment: Alignment.centerRight,
    child: SkeletonBlock(width: 220, height: 44, radius: 22),
  );
}

/// Bayangan daftar riwayat chat yang dikelompokkan per tanggal.
class ChatHistorySkeleton extends StatelessWidget {
  const ChatHistorySkeleton({super.key, this.rows = 4});

  final int rows;

  @override
  Widget build(BuildContext context) => Semantics(
    label: 'Memuat riwayat percakapan',
    liveRegion: true,
    child: ExcludeSemantics(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SkeletonBlock(width: 90, height: 12),
          const SizedBox(height: 12),
          for (var i = 0; i < rows; i++) ...[
            const _HistoryRow(),
            const SizedBox(height: 10),
          ],
        ],
      ),
    ),
  );
}

class _HistoryRow extends StatelessWidget {
  const _HistoryRow();

  @override
  Widget build(BuildContext context) => const Row(
    children: [
      SkeletonBlock(width: 36, height: 36, radius: 12),
      SizedBox(width: 12),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SkeletonBlock(height: 13, width: 180),
            SizedBox(height: 7),
            SkeletonBlock(height: 10, width: 110),
          ],
        ),
      ),
    ],
  );
}
