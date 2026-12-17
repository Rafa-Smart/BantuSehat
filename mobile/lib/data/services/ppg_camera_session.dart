import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter/services.dart';

import '../../domain/entities/heart_rate_entity.dart';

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

  CameraController? get camera => _camera;

  Future<T> _queue<T>(Future<T> Function() action) {
    final next = _pending.then((_) => action());
    _pending = next.then<void>((_) {}, onError: (Object _, StackTrace _) {});
    return next;
  }

  Future<bool> start(void Function(HeartRateSample sample) onSample) {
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
        var torchReady = false;

        await controller.startImageStream((image) {
          if (generation != _generation) return;
          if (!firstFrame.isCompleted) firstFrame.complete(true);
          if (!torchReady) return;

          final elapsed = clock.elapsedMilliseconds;
          if (elapsed - lastSample < 30) return;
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

double? _meanLuminance(CameraImage image) {
  if (image.format.group != ImageFormatGroup.yuv420 || image.planes.isEmpty) {
    return null;
  }
  final plane = image.planes.first;
  var sum = 0;
  var count = 0;
  for (var y = 0; y < image.height; y += 4) {
    final row = y * plane.bytesPerRow;
    for (var x = 0; x < image.width; x += 4) {
      final index = row + x;
      if (index >= plane.bytes.length) break;
      sum += plane.bytes[index];
      count++;
    }
  }
  return count == 0 ? null : sum / count;
}
