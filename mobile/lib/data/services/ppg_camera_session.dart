import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter/services.dart';

import '../../domain/entities/heart_rate_entity.dart';
import '../../domain/services/ppg_signal_processor.dart';

/// Owns one rear-camera stream. New attempts wait for teardown to finish.
class PpgCameraSession {
  PpgCameraSession({
    Future<List<CameraDescription>> Function()? listCameras,
    CameraController Function(CameraDescription)? createController,
  }) : _listCameras = listCameras ?? availableCameras,
       _createController = createController ?? _createRearController;

  final Future<List<CameraDescription>> Function() _listCameras;
  final CameraController Function(CameraDescription) _createController;

  static CameraController _createRearController(CameraDescription camera) =>
      CameraController(
        camera,
        ResolutionPreset.low,
        enableAudio: false,
        imageFormatGroup: ImageFormatGroup.yuv420,
      );

  CameraController? _camera;
  Future<void> _pending = Future.value();
  int _generation = 0;
  Completer<bool>? _firstFrame;
  Timer? _lockTimer;

  /// Jeda sebelum eksposur/fokus dikunci: cukup bagi auto-exposure menyesuaikan
  /// dengan jari + flash, lalu dikunci agar tidak "mengejar" denyut dan meredamnya.
  static const Duration _exposureLockDelay = Duration(milliseconds: 2500);

  CameraController? get camera => _camera;

  Future<T> _queue<T>(Future<T> Function() action) {
    final next = _pending.then((_) => action());
    _pending = next.then<void>((_) {}, onError: (Object _, StackTrace _) {});
    return next;
  }

  Future<bool> start(
    void Function(HeartRateSample sample) onSample, {
    void Function(bool fingerOnLens)? onFingerState,
  }) {
    _cancelFrameWait();
    final generation = ++_generation;
    return _queue(() async {
      await _release();
      if (generation != _generation) return false;
      final cameras = await _listCameras();
      final rear = cameras
          .where((camera) => camera.lensDirection == CameraLensDirection.back)
          .firstOrNull;
      if (rear == null) throw CameraException('noRearCamera', null);
      if (generation != _generation) return false;

      final controller = _createController(rear);
      _camera = controller;

      try {
        await controller.initialize();
        if (generation != _generation) return false;
        final firstFrame = Completer<bool>();
        _firstFrame = firstFrame;
        final clock = Stopwatch()..start();
        final epoch = DateTime.now().millisecondsSinceEpoch;
        var lastSample = -33;
        var frameNo = 0;
        var torchReady = false;

        await controller.startImageStream((image) {
          if (generation != _generation) return;
          if (!firstFrame.isCompleted) firstFrame.complete(true);
          if (!torchReady) return;

          final elapsed = clock.elapsedMilliseconds;
          if (elapsed - lastSample < 30) return;
          if (onFingerState != null && frameNo++ % 6 == 0) {
            onFingerState(_fingerOnLens(image));
          }
          final intensity = _meanLuminance(image);
          if (intensity == null) return;
          lastSample = elapsed;
          onSample(
            HeartRateSample(
              timestampMs: epoch + elapsed,
              redIntensity: intensity,
            ),
          );
        });

        if (!await firstFrame.future.timeout(const Duration(seconds: 6)) ||
            generation != _generation) {
          return false;
        }
        // CameraX caches its torch state across controllers. Explicitly reset it
        // after the analysis use case binds, then enable it for this attempt.
        await controller.setFlashMode(FlashMode.off);
        if (generation != _generation) return false;
        await controller.setFlashMode(FlashMode.torch);
        if (controller.value.hasError) {
          throw CameraException(
            'ppgCameraError',
            controller.value.errorDescription,
          );
        }
        torchReady = generation == _generation;
        if (torchReady) _scheduleExposureLock(controller, generation);
        return torchReady;
      } catch (_) {
        await _release();
        if (generation != _generation) return false;
        rethrow;
      } finally {
        _firstFrame = null;
      }
    });
  }

  void _scheduleExposureLock(CameraController controller, int generation) {
    _lockTimer?.cancel();
    _lockTimer = Timer(_exposureLockDelay, () async {
      if (generation != _generation || !identical(_camera, controller)) return;
      // Tidak semua perangkat mendukung; kegagalan tidak boleh menggagalkan ukur.
      try {
        await controller.setExposureMode(ExposureMode.locked);
      } catch (_) {}
      if (generation != _generation || !identical(_camera, controller)) return;
      try {
        await controller.setFocusMode(FocusMode.locked);
      } catch (_) {}
    });
  }

  void _cancelFrameWait() {
    final frame = _firstFrame;
    if (frame != null && !frame.isCompleted) frame.complete(false);
  }

  Future<void> stop() {
    _generation++;
    _cancelFrameWait();
    return _queue(_release);
  }

  Future<void> _release() async {
    _lockTimer?.cancel();
    _lockTimer = null;
    final controller = _camera;
    _camera = null;
    if (controller == null) return;
    if (controller.value.isInitialized) {
      await _ignoreCameraError(() => controller.setFlashMode(FlashMode.off));
    }
    if (controller.value.isStreamingImages) {
      await _ignoreCameraError(controller.stopImageStream);
    }
    await _ignoreCameraError(controller.dispose);
  }

  Future<void> _ignoreCameraError(Future<void> Function() action) async {
    try {
      await action();
    } on CameraException {
      // A disconnected camera may already have been released by the platform.
    } on PlatformException {
      // Some platform implementations report an already-closed camera directly.
    }
  }
}

/// Rata-rata luma pada 50% area tengah (tempat jari menutup lensa), bukan seluruh
/// frame: tepi yang tidak tertutup jari hanya menambah noise cahaya sekitar.
double? _meanLuminance(CameraImage image) {
  if (image.format.group != ImageFormatGroup.yuv420 || image.planes.isEmpty) {
    return null;
  }
  final plane = image.planes.first;
  var sum = 0;
  var count = 0;
  final y0 = image.height ~/ 4, y1 = image.height * 3 ~/ 4;
  final x0 = image.width ~/ 4, x1 = image.width * 3 ~/ 4;
  for (var y = y0; y < y1; y += 2) {
    final row = y * plane.bytesPerRow;
    for (var x = x0; x < x1; x += 2) {
      final index = row + x;
      if (index >= plane.bytes.length) break;
      sum += plane.bytes[index];
      count++;
    }
  }
  return count == 0 ? null : sum / count;
}

/// Jari menutup lensa bila area tengah terang dan didominasi merah (cahaya flash
/// menembus kulit). Hanya dipakai sebagai umpan balik, tidak memblokir pengukuran.
bool _fingerOnLens(CameraImage image) {
  if (image.format.group != ImageFormatGroup.yuv420 ||
      image.planes.length < 3) {
    return true;
  }
  final y = image.planes[0], u = image.planes[1], v = image.planes[2];
  return PpgSignalProcessor.extractStatsFromYuv420(
    width: image.width,
    height: image.height,
    yBytes: y.bytes,
    uBytes: u.bytes,
    vBytes: v.bytes,
    yRowStride: y.bytesPerRow,
    uvRowStride: u.bytesPerRow,
    uvPixelStride: u.bytesPerPixel ?? 1,
  ).fingerDetected;
}
