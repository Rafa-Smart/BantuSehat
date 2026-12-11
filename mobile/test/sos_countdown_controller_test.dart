import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/repositories/i_sos_config_repository.dart';
import 'package:healty_mobile/domain/services/crisis_sos_throttle.dart';
import 'package:healty_mobile/presentation/controllers/sos_countdown_controller.dart';

class _FakeSosRepo implements ISosConfigRepository {
  _FakeSosRepo({this.countdown = 7, this.includeLocation = true, this.fail});

  final int countdown;
  final bool includeLocation;
  final Object? fail;
  final calls = <Map<String, Object?>>[];

  @override
  Future<SosConfigData> getConfig() async => SosConfigData(
    botConfigured: true,
    patientName: 'P',
    contacts: const [],
    messageTemplate: 'm',
    includeLocation: includeLocation,
    countdownSeconds: countdown,
  );

  @override
  Future<Map<String, dynamic>> triggerSos({
    double? latitude,
    double? longitude,
    double? accuracyMeters,
    String triggerSource = 'manual_sos',
    String? customMessage,
  }) async {
    calls.add({
      'lat': latitude,
      'lng': longitude,
      'trigger_source': triggerSource,
      'custom_message': customMessage,
    });
    if (fail != null) throw fail!;
    return {'sent_count': 1, 'total_active': 1, 'location_included': true, 'sent_to': []};
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Future<({double? lat, double? lng, double? accuracy})> _gps() async =>
    (lat: -6.2, lng: 106.8, accuracy: 12.0);

void main() {
  test('detik di-clamp 5..10 dari config', () async {
    final c = SosCountdownController(
      repository: _FakeSosRepo(countdown: 30),
      readLocation: _gps,
      triggerSource: 'crisis_chat',
    );
    await c.start();
    expect(c.secondsLeft, 10);
    expect(c.phase, SosCountdownPhase.counting);
    final low = SosCountdownController(
      repository: _FakeSosRepo(countdown: 2),
      readLocation: _gps,
    );
    await low.start();
    expect(low.secondsLeft, 5);
  });

  test('tick sampai 0 → dispatch sekali dengan trigger_source crisis_chat', () async {
    final repo = _FakeSosRepo(countdown: 5);
    final c = SosCountdownController(
      repository: repo,
      readLocation: _gps,
      triggerSource: 'crisis_chat',
    );
    await c.start();
    for (var i = 0; i < 8; i++) {
      c.tick();
    }
    await pumpEventQueue();
    await c.dispatchNow();
    expect(repo.calls, hasLength(1));
    expect(repo.calls.single['trigger_source'], 'crisis_chat');
    expect(repo.calls.single['lat'], -6.2);
    expect(c.phase, SosCountdownPhase.sent);
    expect(c.result?['sent_count'], 1);
  });

  test('include_location false → tanpa koordinat', () async {
    final repo = _FakeSosRepo(includeLocation: false);
    final c = SosCountdownController(repository: repo, readLocation: _gps);
    await c.start();
    await c.dispatchNow();
    expect(repo.calls.single['lat'], isNull);
    expect(repo.calls.single['trigger_source'], 'manual_sos');
  });

  test('cancel → tidak ada dispatch', () async {
    final repo = _FakeSosRepo(countdown: 5);
    final c = SosCountdownController(repository: repo, readLocation: _gps);
    await c.start();
    c.cancel();
    for (var i = 0; i < 6; i++) {
      c.tick();
    }
    await pumpEventQueue();
    expect(repo.calls, isEmpty);
    expect(c.phase, SosCountdownPhase.cancelled);
  });

  test('error → phase failed dengan pesan', () async {
    final c = SosCountdownController(
      repository: _FakeSosRepo(fail: StateError('x')),
      readLocation: _gps,
    );
    await c.start();
    await c.dispatchNow();
    expect(c.phase, SosCountdownPhase.failed);
    expect(c.error, 'Gagal mengirim sinyal darurat SOS.');
  });

  test('throttle krisis: sekali per 15 menit', () {
    var now = DateTime(2026, 12, 11, 10);
    final t = CrisisSosThrottle(clock: () => now);
    expect(t.tryAcquire(), isTrue);
    now = now.add(const Duration(minutes: 14, seconds: 59));
    expect(t.tryAcquire(), isFalse);
    now = now.add(const Duration(seconds: 1));
    expect(t.tryAcquire(), isTrue);
  });
}
