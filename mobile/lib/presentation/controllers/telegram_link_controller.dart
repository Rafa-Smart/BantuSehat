import 'dart:async';

import 'package:flutter/widgets.dart';

import '../../core/services/telegram_notification_service.dart';

/// Membuka Telegram langsung dari aplikasi (tanpa browser) dan menunggu akun tertaut.
typedef UrlOpener = Future<bool> Function(Uri uri);

enum TelegramLinkState { idle, opening, waiting, linked, timedOut, failed }

class TelegramLinkController extends ChangeNotifier
    with WidgetsBindingObserver {
  TelegramLinkController({
    required this.service,
    required this.openUrl,
    this.pollInterval = const Duration(seconds: 2),
    this.timeout = const Duration(seconds: 90),
  });

  final TelegramNotificationService service;
  final UrlOpener openUrl;
  final Duration pollInterval;
  final Duration timeout;

  TelegramLinkState state = TelegramLinkState.idle;
  String? errorMessage;
  Timer? _timer;
  Completer<void>? _done;
  DateTime? _deadline;
  bool _observing = false;

  Future<void> start() async {
    if (state == TelegramLinkState.opening ||
        state == TelegramLinkState.waiting) {
      return;
    }
    _set(TelegramLinkState.opening);
    try {
      final token = await service.createLinkToken();
      final opened =
          await openUrl(Uri.parse(token.appLink)) ||
          await openUrl(Uri.parse(token.deepLink));
      if (!opened) {
        errorMessage = 'Aplikasi Telegram tidak bisa dibuka. Pasang Telegram lalu coba lagi.';
        _set(TelegramLinkState.failed);
        return;
      }
    } catch (e) {
      errorMessage = 'Tautan Telegram belum bisa dibuat: $e';
      _set(TelegramLinkState.failed);
      return;
    }

    _set(TelegramLinkState.waiting);
    _observeLifecycle();
    _deadline = DateTime.now().add(timeout);
    _done = Completer<void>();
    _schedule();
    await _done!.future;
  }

  /// Dipanggil saat aplikasi kembali ke latar depan setelah pengguna menekan Start di Telegram.
  Future<void> onAppResumed() async {
    if (state != TelegramLinkState.waiting) return;
    await _check();
  }

  void cancel() => _finish(TelegramLinkState.idle);

  void _schedule() {
    _timer?.cancel();
    _timer = Timer(pollInterval, _tick);
  }

  Future<void> _tick() async {
    if (state != TelegramLinkState.waiting) return;
    if (DateTime.now().isAfter(_deadline!)) {
      errorMessage =
          'Belum terhubung. Tekan Start di Telegram, lalu coba lagi.';
      _finish(TelegramLinkState.timedOut);
      return;
    }
    await _check();
    if (state == TelegramLinkState.waiting) _schedule();
  }

  Future<void> _check() async {
    try {
      final status = await service.fetchStatus();
      if (status.isLinked) _finish(TelegramLinkState.linked);
    } catch (_) {
      // Gagal sesaat: pemantauan lanjut sampai batas waktu.
    }
  }

  void _finish(TelegramLinkState next) {
    _timer?.cancel();
    _timer = null;
    _unobserveLifecycle();
    _set(next);
    final done = _done;
    _done = null;
    if (done != null && !done.isCompleted) done.complete();
  }

  void _set(TelegramLinkState next) {
    state = next;
    notifyListeners();
  }

  void _observeLifecycle() {
    if (_observing) return;
    WidgetsBinding.instance.addObserver(this);
    _observing = true;
  }

  void _unobserveLifecycle() {
    if (!_observing) return;
    WidgetsBinding.instance.removeObserver(this);
    _observing = false;
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) unawaited(onAppResumed());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _unobserveLifecycle();
    _done?.complete();
    _done = null;
    super.dispose();
  }
}
