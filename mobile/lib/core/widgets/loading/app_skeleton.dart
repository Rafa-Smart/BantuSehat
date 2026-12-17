import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';

/// Static surfaces keep loading layouts stable without a frame-by-frame shimmer.
class SkeletonBlock extends StatelessWidget {
  const SkeletonBlock({
    super.key,
    this.width = double.infinity,
    required this.height,
    this.radius = 6,
    this.inverse = false,
  });

  final double width;
  final double height;
  final double radius;
  final bool inverse;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: width,
    height: height,
    child: DecoratedBox(
      decoration: BoxDecoration(
        color: inverse
            ? Colors.white.withValues(alpha: 0.55)
            : MediaQuery.highContrastOf(context)
            ? AppColors.sky300
            : AppColors.surfaceSoft,
        borderRadius: BorderRadius.circular(radius),
      ),
    ),
  );
}

class SkeletonAction extends StatelessWidget {
  const SkeletonAction({super.key, this.inverse = false});

  final bool inverse;

  @override
  Widget build(BuildContext context) => Semantics(
    label: 'Sedang diproses',
    child: FittedBox(
      child: SkeletonBlock(width: 18, height: 6, inverse: inverse),
    ),
  );
}

class SkeletonLabel extends StatelessWidget {
  const SkeletonLabel(this.label, {super.key, required this.busy});

  final String label;
  final bool busy;

  @override
  Widget build(BuildContext context) => Stack(
    alignment: Alignment.center,
    children: [
      Visibility.maintain(visible: !busy, child: Text(label)),
      if (busy) const SkeletonAction(),
    ],
  );
}

enum SkeletonLayout { list, form, conversation, document, media }

class ContentSkeleton extends StatelessWidget {
  const ContentSkeleton({
    super.key,
    this.layout = SkeletonLayout.list,
    this.count = 3,
    this.label = 'Memuat konten',
  });

  final SkeletonLayout layout;
  final int count;
  final String label;

  @override
  Widget build(BuildContext context) => Semantics(
    label: label,
    liveRegion: true,
    child: ExcludeSemantics(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (var index = 0; index < count; index++) ...[
              if (index > 0) const SizedBox(height: 10),
              _buildPlaceholder(index),
            ],
          ],
        ),
      ),
    ),
  );

  Widget _buildPlaceholder(int index) => switch (layout) {
    SkeletonLayout.list => const _ListPlaceholder(),
    SkeletonLayout.form => const _FormPlaceholder(),
    SkeletonLayout.conversation => _ConversationPlaceholder(
      outgoing: index.isOdd,
    ),
    SkeletonLayout.document => const _DocumentPlaceholder(),
    SkeletonLayout.media => const SkeletonBlock(height: 220, radius: 22),
  };
}

class _ListPlaceholder extends StatelessWidget {
  const _ListPlaceholder();

  /// Meniru kartu daftar (ikon, judul, baris meta, dan chip status).
  @override
  Widget build(BuildContext context) => const _SkeletonSurface(
    padding: EdgeInsets.all(16),
    radius: 18,
    child: Row(
      children: [
        SkeletonBlock(width: 44, height: 44, radius: 14),
        SizedBox(width: 14),
        Expanded(child: _SkeletonLines()),
        SizedBox(width: 10),
        SkeletonBlock(width: 64, height: 24, radius: 999),
      ],
    ),
  );
}

class _FormPlaceholder extends StatelessWidget {
  const _FormPlaceholder();

  /// Meniru satu kolom isian: label kecil di atas kotak input setinggi 52.
  @override
  Widget build(BuildContext context) => const Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      SkeletonBlock(width: 96, height: 10),
      SizedBox(height: 9),
      SkeletonBlock(height: 52, radius: 14),
    ],
  );
}

class _ConversationPlaceholder extends StatelessWidget {
  const _ConversationPlaceholder({required this.outgoing});

  final bool outgoing;

  @override
  Widget build(BuildContext context) => FractionallySizedBox(
    widthFactor: outgoing ? 0.62 : 0.79,
    alignment: outgoing ? Alignment.centerRight : Alignment.centerLeft,
    child: const _SkeletonSurface(child: _SkeletonLines()),
  );
}

class _DocumentPlaceholder extends StatelessWidget {
  const _DocumentPlaceholder();

  /// Meniru kartu dokumen: judul bagian, lalu tiga paragraf.
  @override
  Widget build(BuildContext context) => const _SkeletonSurface(
    padding: EdgeInsets.all(18),
    radius: 18,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SkeletonBlock(width: 160, height: 14),
        SizedBox(height: 14),
        SkeletonBlock(height: 10),
        SizedBox(height: 8),
        SkeletonBlock(height: 10),
        SizedBox(height: 8),
        SkeletonBlock(width: 220, height: 10),
      ],
    ),
  );
}

class _SkeletonLines extends StatelessWidget {
  const _SkeletonLines();

  @override
  Widget build(BuildContext context) => const Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      FractionallySizedBox(
        widthFactor: 0.72,
        alignment: Alignment.centerLeft,
        child: SkeletonBlock(height: 11),
      ),
      SizedBox(height: 7),
      FractionallySizedBox(
        widthFactor: 0.46,
        alignment: Alignment.centerLeft,
        child: SkeletonBlock(height: 8),
      ),
    ],
  );
}

class _SkeletonSurface extends StatelessWidget {
  const _SkeletonSurface({
    required this.child,
    this.padding = const EdgeInsets.all(12),
    this.radius = 12,
  });

  final Widget child;
  final EdgeInsets padding;
  final double radius;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: AppColors.surfacePure,
      border: Border.all(color: AppColors.surfaceLine),
      borderRadius: BorderRadius.circular(radius),
    ),
    child: Padding(padding: padding, child: child),
  );
}
