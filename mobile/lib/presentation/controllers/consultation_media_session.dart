import 'dart:async';

import 'package:daily_flutter/daily_flutter.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../../core/network/api_client.dart';

class ConsultationMediaSession extends ChangeNotifier {
  ConsultationMediaSession({
    required this.fetchCredentials,
    this.createCall = CallClient.create,
    this.requestPermissions = _requestPermissions,
  });

  final Future<Map<String, dynamic>> Function() fetchCredentials;
  final Future<CallClient> Function() createCall;
  final Future<bool> Function() requestPermissions;
  final localVideo = VideoViewController();
  final remoteVideo = VideoViewController();

  static const _joinTimeout = Duration(seconds: 25);
  static const _cleanupTimeout = Duration(seconds: 4);
  static const _missingPaymentMethod = 'account-missing-payment-method';
  static const _providerUnavailable =
      'Layanan video sedang tidak tersedia. Hubungi dukungan BantuSehat untuk melanjutkan konsultasi.';

  CallClient? _call;
  StreamSubscription<Event>? _events;
  int _attempt = 0;
  bool _disposed = false;
  bool _busy = false;
  DateTime? joinedAt;
  DateTime? startsAt;
  DateTime? expiresAt;
  bool peerJoinedOnce = false;
  bool peerOnline = false;

  /// Mikrofon lawan bicara mengirim suara (null = belum diketahui).
  bool? peerMicOn;
  bool speakerOn = true;
  String? notice;

  bool get busy => _busy;
  bool get joined => joinedAt != null;
  bool get cameraEnabled => _call?.inputs.camera.isEnabled ?? false;
  bool get microphoneEnabled => _call?.inputs.microphone.isEnabled ?? false;

  bool _owns(int attempt) => !_disposed && attempt == _attempt;

  Future<void> join() async {
    if (_disposed || _busy || joined) return;
    final attempt = ++_attempt;
    _busy = true;
    peerJoinedOnce = false;
    peerOnline = false;
    _announce('Memeriksa izin kamera dan mikrofon…');
    try {
      final permitted = await requestPermissions();
      if (!_owns(attempt)) return;
      if (!permitted) {
        _announce(
          'Izin kamera dan mikrofon diperlukan. Aktifkan di Pengaturan aplikasi lalu coba lagi.',
        );
        return;
      }
      _announce('Membuka ruang video…');
      final credentials = await fetchCredentials();
      if (!_owns(attempt)) return;
      final rawUrl = credentials['room_url'];
      final url = rawUrl is String ? Uri.tryParse(rawUrl) : null;
      final token = credentials['token'];
      if (url == null ||
          url.scheme != 'https' ||
          url.host.isEmpty ||
          token is! String ||
          token.isEmpty) {
        throw const FormatException('Data ruang video tidak valid.');
      }
      startsAt = DateTime.tryParse(credentials['starts_at']?.toString() ?? '');
      expiresAt = DateTime.tryParse(
        credentials['expires_at']?.toString() ?? '',
      );

      final call = await createCall();
      if (!_owns(attempt)) {
        await _disposeClient(call);
        return;
      }
      _call = call;
      _events = call.events.listen(
        (event) => _handleEvent(event, call, attempt),
      );
      await call.join(url: url, token: token).timeout(_joinTimeout);
      if (!_owns(attempt)) return;

      joinedAt = DateTime.now();
      await _routeAudio(call, attempt);
      if (!microphoneEnabled) await _changeInput(microphone: true);
      await _refreshTracks(call, attempt);
      if (_owns(attempt)) _announce('Konsultasi terhubung.');
    } catch (error) {
      if (_owns(attempt)) {
        await leave(reason: 'Tidak dapat masuk: ${_userMessage(error)}');
      }
    } finally {
      if (_owns(attempt)) {
        _busy = false;
        notifyListeners();
      }
    }
  }

  void _handleEvent(Event event, CallClient call, int attempt) {
    if (!_owns(attempt)) return;
    switch (event) {
      case CallStateUpdatedEvent(:final stateData)
          when stateData.state == CallState.left:
        unawaited(leave(reason: 'Panggilan terputus atau sudah berakhir.'));
      case ParticipantJoinedEvent() ||
          ParticipantUpdatedEvent() ||
          ParticipantLeftEvent():
        unawaited(_refreshTracks(call, attempt));
      case InputsUpdatedEvent():
        notifyListeners();
      case ErrorEvent(:final message):
        if (message.contains(_missingPaymentMethod)) {
          unawaited(leave(reason: _providerUnavailable));
        } else {
          _announce('Sambungan video terganggu. Coba masuk kembali.');
        }
      default:
        break;
    }
  }

  Future<void> _refreshTracks(CallClient call, int attempt) async {
    if (!_owns(attempt)) return;
    try {
      await localVideo.setTrack(call.participants.local.media?.camera.track);
      if (!_owns(attempt)) return;
      final remote = call.participants.remote.values;
      peerOnline = remote.isNotEmpty;
      peerJoinedOnce = peerJoinedOnce || peerOnline;
      peerMicOn = remote.isEmpty ? null : !remote.first.isMicrophoneMuted;
      await remoteVideo.setTrack(remote.firstOrNull?.media?.camera.track);
      if (_owns(attempt)) notifyListeners();
    } catch (_) {
      if (_owns(attempt)) {
        _announce(
          'Video belum bisa ditampilkan. Coba masuk kembali bila gangguan berlanjut.',
        );
      }
    }
  }

  Future<void> leave({String reason = 'Panggilan selesai.'}) async {
    if (_disposed || (_call == null && !joined && !_busy)) return;
    final attempt = ++_attempt;
    final events = _events;
    final call = _call;
    _events = null;
    _call = null;
    joinedAt = null;
    peerOnline = false;
    peerMicOn = null;
    _busy = true;
    _announce(reason);
    await events?.cancel();
    await _disposeClient(call);
    if (!_owns(attempt)) return;
    try {
      await localVideo.setTrack(null);
      if (_owns(attempt)) await remoteVideo.setTrack(null);
    } catch (_) {
      // The native views may already be disconnected.
    } finally {
      if (_owns(attempt)) {
        _busy = false;
        notifyListeners();
      }
    }
  }

  /// Suara lawan bicara keluar lewat speaker, kecuali headset kabel atau Bluetooth terpasang.
  /// Tanpa ini Android memakai earpiece (sangat pelan bila HP tidak ditempel ke telinga).
  Future<void> _routeAudio(CallClient call, int attempt) async {
    if (!_owns(attempt)) return;
    try {
      final ids = call.availableDevices.audio.map((d) => d.deviceId).toSet();
      final target = ids.contains(DeviceId.wired)
          ? DeviceId.wired
          : ids.contains(DeviceId.bluetooth)
          ? DeviceId.bluetooth
          : DeviceId.speakerPhone;
      await call.setAudioDevice(deviceId: target);
      speakerOn = target == DeviceId.speakerPhone;
    } catch (_) {
      speakerOn = false;
      _announce(
        'Suara belum bisa diarahkan ke speaker. Tekan tombol speaker di bawah.',
      );
    }
  }

  /// Beralih antara speaker dan earpiece (suara lawan bicara terdengar pelan di earpiece).
  Future<void> toggleSpeaker() async {
    final call = _call;
    if (call == null || !joined) return;
    final next = !speakerOn;
    try {
      await call.setAudioDevice(
        deviceId: next ? DeviceId.speakerPhone : DeviceId.earpiece,
      );
      speakerOn = next;
      notifyListeners();
    } catch (_) {
      _announce('Keluaran suara belum bisa diubah.');
    }
  }

  Future<void> toggleCamera() => _changeInput(camera: !cameraEnabled);
  Future<void> toggleMicrophone() =>
      _changeInput(microphone: !microphoneEnabled);

  Future<void> _changeInput({bool? camera, bool? microphone}) async {
    final call = _call;
    if (call == null || !joined) return;
    try {
      await call.setInputsEnabled(camera: camera, microphone: microphone);
    } catch (_) {
      if (identical(call, _call)) {
        _announce('Kamera atau mikrofon belum bisa diubah.');
      }
    }
  }

  void _announce(String text) {
    if (_disposed) return;
    notice = text;
    notifyListeners();
  }

  static Future<bool> _requestPermissions() async {
    const channel = MethodChannel('id.healty.mobile/video_call');
    try {
      return await channel.invokeMethod<bool>('requestCallPermissions') ??
          false;
    } on MissingPluginException {
      // On iOS the Daily SDK requests access when capture starts.
      return !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS;
    }
  }

  static String _userMessage(Object error) => switch (error) {
    OperationFailedException(:final message)
        when message.contains(_missingPaymentMethod) =>
      _providerUnavailable,
    ApiException(:final message) => message,
    FormatException(:final message) => message,
    TimeoutException() => 'Ruang video belum merespons. Coba masuk kembali.',
    _ => 'Periksa sambungan internet lalu coba masuk kembali.',
  };

  static Future<void> _disposeClient(CallClient? call) async {
    if (call == null) return;
    try {
      if (call.callState == CallState.joined ||
          call.callState == CallState.joining) {
        await call.leave().timeout(_cleanupTimeout);
      }
    } catch (_) {
      // A dropped connection can already be closed.
    }
    try {
      await call.dispose().timeout(_cleanupTimeout);
    } catch (_) {
      // Cleanup must not prevent a retry.
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _attempt++;
    final events = _events;
    final call = _call;
    _events = null;
    _call = null;
    unawaited(() async {
      await events?.cancel();
      await _disposeClient(call);
    }());
    localVideo.dispose();
    remoteVideo.dispose();
    super.dispose();
  }
}
