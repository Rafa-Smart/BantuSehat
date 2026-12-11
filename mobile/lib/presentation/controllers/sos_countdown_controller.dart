import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../../domain/repositories/i_sos_config_repository.dart';

enum SosCountdownPhase { counting, sending, sent, failed, cancelled }

typedef SosLocationReader =
    Future<({double? lat, double? lng, double? accuracy})> Function();

/// Port logika `SosCountdownModal` web: hitung mundur 5..10 detik lalu kirim
/// SOS Telegram sekali saja (otomatis atau "Kirim Sekarang").
class SosCountdownController extends ChangeNotifier {
  SosCountdownController({
    required this.repository,
    required this.readLocation,
    this.triggerSource = 'manual_sos',
    this.customMessage,
    int initialSeconds = 7,
  }) : _secondsLeft = _clampSeconds(initialSeconds);

  static const fallbackError = 'Gagal mengirim sinyal darurat SOS.';

  final ISosConfigRepository repository;
  final SosLocationReader readLocation;
  final String triggerSource;
  final String? customMessage;

  int _secondsLeft;
  SosCountdownPhase _phase = SosCountdownPhase.counting;
  Map<String, dynamic>? _result;
  String? _error;
  bool _includeLocation = true;
  bool _dispatched = false;
  bool _disposed = false;

  int get secondsLeft => _secondsLeft;
  SosCountdownPhase get phase => _phase;
  Map<String, dynamic>? get result => _result;
  String? get error => _error;

  static int _clampSeconds(int value) => value.clamp(5, 10);

  /// Membaca config SOS (durasi & izin lokasi); gagal → pakai default.
  Future<void> start() async {
    try {
      final config = await repository.getConfig();
      _includeLocation = config.includeLocation;
      if (config.countdownSeconds > 0 && _phase == SosCountdownPhase.counting) {
        _secondsLeft = _clampSeconds(config.countdownSeconds);
      }
    } catch (_) {
      // Default dipakai seperti web.
    }
    _notify();
  }

  /// Dipanggil Timer widget tiap detik.
  void tick() {
    if (_phase != SosCountdownPhase.counting) return;
    if (_secondsLeft > 0) _secondsLeft -= 1;
    _notify();
    if (_secondsLeft <= 0) dispatchNow();
  }

  Future<void> dispatchNow() async {
    if (_dispatched || _phase == SosCountdownPhase.cancelled) return;
    _dispatched = true;
    _phase = SosCountdownPhase.sending;
    _error = null;
    _notify();
    try {
      final coords = _includeLocation
          ? await readLocation()
          : (lat: null, lng: null, accuracy: null);
      _result = await repository.triggerSos(
        latitude: coords.lat,
        longitude: coords.lng,
        accuracyMeters: coords.accuracy,
        triggerSource: triggerSource,
        customMessage: customMessage,
      );
      _phase = SosCountdownPhase.sent;
    } catch (error) {
      _error = error is ApiException && error.message.trim().isNotEmpty
          ? error.message
          : fallbackError;
      _phase = SosCountdownPhase.failed;
    }
    _notify();
  }

  void cancel() {
    if (_phase != SosCountdownPhase.counting) return;
    _phase = SosCountdownPhase.cancelled;
    _notify();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
