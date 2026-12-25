import 'dart:async';

/// Menjaga pengingat di Android tetap sama dengan server (dan perangkat lain, mis. web):
/// sinkron saat aplikasi kembali dibuka dan berkala selama aplikasi tampil.
/// Jeda minimum mencegah permintaan beruntun; kegagalan jaringan diabaikan (offline-first).
class ReminderAutoSync {
  ReminderAutoSync({
    required this.sync,
    this.minGap = const Duration(seconds: 45),
    this.interval = const Duration(seconds: 90),
    DateTime Function()? now,
  }) : _now = now ?? DateTime.now;

  final Future<void> Function() sync;
  final Duration minGap;
  final Duration interval;
  final DateTime Function() _now;
  Timer? _timer;
  DateTime? _lastRun;
  bool _running = false;

  void start() {
    _timer ??= Timer.periodic(interval, (_) => trigger());
    trigger();
  }

  void stop() {
    _timer?.cancel();
    _timer = null;
  }

  /// Dipanggil saat aplikasi kembali ke latar depan.
  Future<void> trigger() async {
    final last = _lastRun;
    if (_running || (last != null && _now().difference(last) < minGap)) return;
    _running = true;
    _lastRun = _now();
    try {
      await sync();
    } catch (_) {
      // Tetap tersimpan lokal; percobaan berikutnya menyusul.
    } finally {
      _running = false;
    }
  }
}
