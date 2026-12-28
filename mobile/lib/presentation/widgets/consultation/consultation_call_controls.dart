import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../controllers/consultation_media_session.dart';

/// Tombol kamera, mikrofon, dan keluar saat sudah terhubung di ruang video.
class ConsultationCallControls extends StatelessWidget {
  const ConsultationCallControls({super.key, required this.media});

  final ConsultationMediaSession media;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        IconButton.filledTonal(
          onPressed: media.toggleCamera,
          tooltip: media.cameraEnabled ? 'Matikan kamera' : 'Nyalakan kamera',
          icon: Icon(
            media.cameraEnabled
                ? Icons.videocam_rounded
                : Icons.videocam_off_rounded,
          ),
        ),
        const SizedBox(width: 10),
        IconButton.filledTonal(
          onPressed: media.toggleMicrophone,
          tooltip: media.microphoneEnabled ? 'Bisukan' : 'Nyalakan mikrofon',
          icon: Icon(
            media.microphoneEnabled ? Icons.mic_rounded : Icons.mic_off_rounded,
          ),
        ),
        const SizedBox(width: 10),
        IconButton.filledTonal(
          onPressed: media.toggleSpeaker,
          tooltip: media.speakerOn ? 'Pindah ke earpiece' : 'Aktifkan speaker',
          icon: Icon(
            media.speakerOn ? Icons.volume_up_rounded : Icons.hearing_rounded,
          ),
        ),
        const SizedBox(width: 10),
        FilledButton.icon(
          onPressed: () => unawaited(media.leave()),
          style: FilledButton.styleFrom(backgroundColor: AppColors.rose600),
          icon: const Icon(Icons.call_end_rounded),
          label: const Text('Keluar'),
        ),
      ],
    );
  }
}
