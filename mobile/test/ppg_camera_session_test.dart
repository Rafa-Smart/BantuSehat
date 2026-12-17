import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/services/ppg_camera_session.dart';

const _front = CameraDescription(
  name: 'front',
  lensDirection: CameraLensDirection.front,
  sensorOrientation: 90,
);
const _rear = CameraDescription(
  name: 'rear',
  lensDirection: CameraLensDirection.back,
  sensorOrientation: 90,
);

void main() {
  test('retry enables rear torch after the old camera has closed', () async {
    final calls = <String>[];
    final tearingDown = Completer<void>();
    var attempts = 0;
    final session = PpgCameraSession(
      listCameras: () async => [_front, _rear],
      createController: (camera) {
        expect(camera, _rear);
        return _TestCamera(camera, ++attempts, calls, tearingDown);
      },
    );

    expect(await session.start((_) {}), isTrue);
    final stop = session.stop();
    final retry = session.start((_) {});
    await Future<void>.delayed(Duration.zero);
    expect(calls, [
      '1:initialize',
      '1:stream',
      '1:off',
      '1:torch',
      '1:off',
      '1:stop',
      '1:dispose',
    ]);

    tearingDown.complete();
    await stop;
    expect(await retry, isTrue);
    await session.stop();
    expect(calls.skip(7), [
      '2:initialize',
      '2:stream',
      '2:off',
      '2:torch',
      '2:off',
      '2:stop',
      '2:dispose',
    ]);
  });
}

class _TestCamera extends CameraController {
  _TestCamera(
    CameraDescription description,
    this.attempt,
    this.calls,
    this.tearingDown,
  ) : super(description, ResolutionPreset.low);

  final int attempt;
  final List<String> calls;
  final Completer<void> tearingDown;

  @override
  Future<void> initialize() async {
    calls.add('$attempt:initialize');
    value = value.copyWith(isInitialized: true);
  }

  @override
  Future<void> startImageStream(void Function(CameraImage) onAvailable) async {
    calls.add('$attempt:stream');
    value = value.copyWith(isStreamingImages: true);
    onAvailable(_FirstFrame());
  }

  @override
  Future<void> stopImageStream() async {
    calls.add('$attempt:stop');
  }

  @override
  Future<void> setFlashMode(FlashMode mode) async {
    calls.add('$attempt:${mode.name}');
  }

  @override
  Future<void> dispose() async {
    calls.add('$attempt:dispose');
    if (attempt == 1) await tearingDown.future;
    await super.dispose();
  }
}

class _FirstFrame implements CameraImage {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
