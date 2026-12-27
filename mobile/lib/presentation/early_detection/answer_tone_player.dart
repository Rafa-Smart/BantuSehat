import 'package:flutter/services.dart';

import '../../domain/services/early_detection/answer_tone.dart';
import '../../domain/services/hearing_calibration.dart';

const _channel = MethodChannel('id.healty.mobile/audio_tone');

/// Memutar ulang satu nada dari lembar jawaban (untuk dokter); false bila perangkat tidak mendukung.
Future<bool> playAnswerTone(AnswerTone tone) async {
  try {
    await _channel.invokeMethod('playTone', {
      'frequencyHz': tone.hz,
      'ear': tone.ear,
      'amplitude': hearingToneAmplitude(tone.hz, tone.db),
      'durationMs': 800,
    });
    return true;
  } catch (_) {
    return false;
  }
}
