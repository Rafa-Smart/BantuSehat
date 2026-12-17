import 'package:flutter/material.dart';

import 'app_skeleton.dart';

/// A preview that reserves space and decodes near the size used on screen.
class NetworkImageSkeleton extends StatelessWidget {
  const NetworkImageSkeleton({
    super.key,
    required this.url,
    required this.height,
    required this.errorBuilder,
    this.width = double.infinity,
  });

  final String url;
  final double width;
  final double height;
  final ImageErrorWidgetBuilder errorBuilder;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: width,
    height: height,
    child: LayoutBuilder(
      builder: (context, constraints) {
        final scale = MediaQuery.devicePixelRatioOf(context);
        final decodeWidth =
            constraints.hasBoundedWidth && constraints.maxWidth > 0
            ? (constraints.maxWidth * scale).ceil()
            : null;
        final image = NetworkImage(url);
        return Image(
          image: ResizeImage.resizeIfNeeded(decodeWidth, null, image),
          width: width,
          height: height,
          fit: BoxFit.cover,
          errorBuilder: errorBuilder,
          frameBuilder: (context, child, frame, wasSynchronouslyLoaded) =>
              wasSynchronouslyLoaded || frame != null
              ? child
              : SizedBox.expand(
                  child: SkeletonBlock(height: height, radius: 0),
                ),
        );
      },
    ),
  );
}
