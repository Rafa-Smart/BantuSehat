import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/feedback/rate_limit_feedback.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  group('rateLimitMessage', () {
    test('menyebut detik bila jeda kurang dari satu menit', () {
      expect(
        rateLimitMessage(const Duration(seconds: 42)),
        'Terlalu banyak permintaan. Coba lagi dalam 42 detik.',
      );
    });

    test('menyebut menit dibulatkan ke atas bila jeda satu menit atau lebih', () {
      expect(
        rateLimitMessage(const Duration(seconds: 150)),
        'Terlalu banyak permintaan. Coba lagi dalam 3 menit.',
      );
    });

    test('memberi pesan umum bila jeda tidak diketahui', () {
      expect(
        rateLimitMessage(null),
        'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.',
      );
    });
  });

  group('parseRetryAfter', () {
    test('membaca detik yang valid', () {
      expect(parseRetryAfter('60'), const Duration(seconds: 60));
      expect(parseRetryAfter(' 7 '), const Duration(seconds: 7));
    });

    test('mengabaikan nilai yang tidak valid atau nol', () {
      expect(parseRetryAfter(null), isNull);
      expect(parseRetryAfter('abc'), isNull);
      expect(parseRetryAfter('0'), isNull);
      expect(parseRetryAfter('-5'), isNull);
    });
  });

  testWidgets('SnackBar muncul di layar saat ada batas permintaan', (tester) async {
    final feedback = RateLimitFeedback();
    addTearDown(feedback.dispose);

    await tester.pumpWidget(
      MaterialApp(
        scaffoldMessengerKey: rateLimitMessengerKey,
        home: const Scaffold(body: SizedBox.shrink()),
      ),
    );
    final subscription = attachRateLimitSnackBars(feedback: feedback);
    addTearDown(subscription.cancel);

    feedback.report(retryAfter: const Duration(seconds: 30));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(
      find.text('Terlalu banyak permintaan. Coba lagi dalam 30 detik.'),
      findsOneWidget,
    );
  });

  testWidgets('klik berulang tidak menumpuk SnackBar', (tester) async {
    final feedback = RateLimitFeedback();
    addTearDown(feedback.dispose);

    await tester.pumpWidget(
      MaterialApp(
        scaffoldMessengerKey: rateLimitMessengerKey,
        home: const Scaffold(body: SizedBox.shrink()),
      ),
    );
    final subscription = attachRateLimitSnackBars(feedback: feedback);
    addTearDown(subscription.cancel);

    for (var i = 0; i < 3; i++) {
      feedback.report(retryAfter: const Duration(seconds: 10));
    }
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.byType(SnackBar), findsOneWidget);
  });

  test('respons 429 dari backend dilaporkan ke aliran umpan balik', () async {
    final received = <RateLimitNotice>[];
    final subscription = rateLimitFeedback.notices.listen(received.add);
    addTearDown(subscription.cancel);

    final client = ApiClient(
      client: MockClient(
        (_) async => http.Response(
          '{"detail":"Batas permintaan tercapai."}',
          429,
          headers: {'retry-after': '25'},
        ),
      ),
    );

    await expectLater(
      client.get('https://api.example.test/measurements'),
      throwsA(isA<ApiException>()),
    );
    await Future<void>.delayed(Duration.zero);

    expect(received, hasLength(1));
    expect(received.single.retryAfter, const Duration(seconds: 25));
    expect(received.single.message, contains('25 detik'));
  });
}
