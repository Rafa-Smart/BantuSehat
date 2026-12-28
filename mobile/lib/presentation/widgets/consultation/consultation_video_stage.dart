import 'package:flutter/foundation.dart';
import 'package:daily_flutter/daily_flutter.dart';
import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../controllers/consultation_media_session.dart';

/// Panggung video: video lawan bicara, pratinjau diri sendiri, dan sisa waktu sesi.
class ConsultationVideoStage extends StatelessWidget {
  const ConsultationVideoStage({
    super.key,
    required this.media,
    required this.loadingDetails,
    required this.showTimer,
    required this.remainingLabel,
  });

  final ConsultationMediaSession media;
  final bool loadingDetails;
  final bool showTimer;
  final ValueListenable<String> remainingLabel;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(22),
      child: ColoredBox(
        color: AppColors.navy900,
        child: Stack(
          children: [
            Positioned.fill(child: _remote()),
            if (media.joined)
              Positioned(
                right: 12,
                top: 12,
                width: 116,
                height: 156,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(16),
                  child: ColoredBox(
                    color: AppColors.navy800,
                    child: VideoView(
                      controller: media.localVideo,
                      fit: VideoViewFit.cover,
                    ),
                  ),
                ),
              ),
            if (media.joined && showTimer)
              Positioned(left: 12, top: 12, child: _timer()),
          ],
        ),
      ),
    );
  }

  Widget _remote() {
    if (media.joined) {
      return VideoView(controller: media.remoteVideo, fit: VideoViewFit.cover);
    }
    if (media.busy || loadingDetails) {
      return const Center(
        child: SizedBox(
          width: 96,
          child: SkeletonBlock(height: 64, inverse: true),
        ),
      );
    }
    return const Center(
      child: Icon(Icons.video_call_rounded, color: AppColors.sky300, size: 68),
    );
  }

  Widget _timer() => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
    decoration: BoxDecoration(
      color: Colors.black54,
      borderRadius: BorderRadius.circular(20),
    ),
    child: ValueListenableBuilder<String>(
      valueListenable: remainingLabel,
      builder: (_, remaining, _) => Text(
        'Sisa $remaining',
        style: const TextStyle(
          color: Colors.white,
          fontSize: 12,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
  );
}
