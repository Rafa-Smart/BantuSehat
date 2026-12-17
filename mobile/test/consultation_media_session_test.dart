import 'dart:async';

import 'package:daily_flutter/daily_flutter.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/presentation/controllers/consultation_media_session.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'denied permission does not request a consultation token or start Daily',
    () async {
      final session = ConsultationMediaSession(
        requestPermissions: () async => false,
        fetchCredentials: () async => throw StateError('credentials called'),
        createCall: () async => throw StateError('Daily started'),
      );
      addTearDown(session.dispose);

      await session.join();
      expect(session.busy, isFalse);
      expect(session.joined, isFalse);
      expect(session.notice, contains('Izin kamera'));
    },
  );

  test('releases a Daily client that finishes creating after the screen is disposed', () async {
    final client = _TestCallClient();
    final starting = Completer<void>();
    final created = Completer<CallClient>();
    final session = ConsultationMediaSession(
      requestPermissions: () async => true,
      fetchCredentials: () async => {
        'room_url': 'https://example.daily.co/room',
        'token': 'fixture',
      },
      createCall: () {
        starting.complete();
        return created.future;
      },
    );

    final joining = session.join();
    await starting.future;
    session.dispose();
    created.complete(client);
    await joining;
    expect(client.destroyed, isTrue);
  });

  test(
    'reports a native provider error without disclosing room credentials',
    () async {
      final session = ConsultationMediaSession(
        requestPermissions: () async => true,
        fetchCredentials: () async => {
          'room_url': 'https://example.daily.co/room',
          'token': 'fixture-token',
        },
        createCall: () async => throw StateError('Daily error: fixture-token'),
      );
      addTearDown(session.dispose);

      await session.join();
      expect(session.busy, isFalse);
      expect(session.joined, isFalse);
      expect(session.notice, contains('Periksa sambungan internet'));
      expect(session.notice, isNot(contains('fixture-token')));
    },
  );

  test(
    'explains a provider account failure and allows another attempt',
    () async {
      final session = ConsultationMediaSession(
        requestPermissions: () async => true,
        fetchCredentials: () async => {
          'room_url': 'https://example.daily.co/room',
          'token': 'fixture',
        },
        createCall: () async => throw OperationFailedException(
          'join failed: Connection(Api(RoomLookup(RoomInfoError(Unhandled("account-missing-payment-method")))))',
        ),
      );
      addTearDown(session.dispose);

      await session.join();
      expect(session.busy, isFalse);
      expect(session.notice, contains('Layanan video sedang tidak tersedia.'));
    },
  );
}

class _TestCallClient implements CallClient {
  bool destroyed = false;

  @override
  CallState get callState => CallState.initialized;

  @override
  Future<void> dispose() async {
    destroyed = true;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
