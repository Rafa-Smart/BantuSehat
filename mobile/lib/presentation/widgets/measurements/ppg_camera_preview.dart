import 'package:camera/camera.dart';
import 'package:flutter/material.dart';

import '../../../core/widgets/loading/app_skeleton.dart';

class PpgCameraPreview extends StatelessWidget {
  const PpgCameraPreview({super.key, required this.controller});

  final CameraController? controller;

  @override
  Widget build(BuildContext context) {
    final camera = controller;
    return SizedBox(
      width: 160,
      height: 130,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: camera == null
            ? const SkeletonBlock(height: 130)
            : CameraPreview(camera),
      ),
    );
  }
}
