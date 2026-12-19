import 'dart:async';

import 'package:flutter/material.dart';

/// Satu sumber pesan batas permintaan untuk semua jalur jaringan
/// (ApiClient untuk backend, dan Supabase Auth untuk login, daftar, serta pulihkan sandi).
String rateLimitMessage(Duration? retryAfter) {
  const base = 'Terlalu banyak permintaan.';
  final seconds = retryAfter?.inSeconds ?? 0;
  if (seconds <= 0) return '$base Tunggu sebentar lalu coba lagi.';
  if (seconds < 60) return '$base Coba lagi dalam $seconds detik.';
  return '$base Coba lagi dalam ${(seconds / 60).ceil()} menit.';
}

/// Membaca header Retry-After yang berupa detik. Mengembalikan null bila tidak valid.
Duration? parseRetryAfter(String? header) {
  final seconds = int.tryParse(header?.trim() ?? '');
  if (seconds == null || seconds <= 0) return null;
  return Duration(seconds: seconds);
}

class RateLimitNotice {
  const RateLimitNotice({required this.message, this.retryAfter});

  final String message;
  final Duration? retryAfter;
}

/// Aliran kejadian batas permintaan. Setiap kejadian dikirim meski pesannya sama,
/// sehingga spam klik tetap menampilkan umpan balik.
class RateLimitFeedback {
  final StreamController<RateLimitNotice> _controller =
      StreamController<RateLimitNotice>.broadcast();

  Stream<RateLimitNotice> get notices => _controller.stream;

  void report({Duration? retryAfter}) {
    if (_controller.isClosed) return;
    _controller.add(
      RateLimitNotice(
        message: rateLimitMessage(retryAfter),
        retryAfter: retryAfter,
      ),
    );
  }

  Future<void> dispose() => _controller.close();
}

final RateLimitFeedback rateLimitFeedback = RateLimitFeedback();

/// Kunci untuk menampilkan SnackBar dari luar widget tree (dipasang di MaterialApp).
final GlobalKey<ScaffoldMessengerState> rateLimitMessengerKey =
    GlobalKey<ScaffoldMessengerState>();

/// Menampilkan SnackBar setiap ada batas permintaan. SnackBar sebelumnya diganti
/// agar klik berulang tidak menumpuk banyak pesan.
StreamSubscription<RateLimitNotice> attachRateLimitSnackBars({
  RateLimitFeedback? feedback,
}) {
  final source = feedback ?? rateLimitFeedback;
  return source.notices.listen((notice) {
    final messenger = rateLimitMessengerKey.currentState;
    if (messenger == null) return;
    messenger
      ..clearSnackBars()
      ..showSnackBar(
        SnackBar(
          content: Text(notice.message),
          duration: _displayDuration(notice.retryAfter),
          behavior: SnackBarBehavior.floating,
        ),
      );
  });
}

Duration _displayDuration(Duration? retryAfter) {
  const minimum = Duration(seconds: 4);
  const maximum = Duration(seconds: 8);
  final requested = retryAfter ?? minimum;
  if (requested < minimum) return minimum;
  if (requested > maximum) return maximum;
  return requested;
}
