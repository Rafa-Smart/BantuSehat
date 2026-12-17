import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/services/telegram_notification_service.dart';
import 'package:healty_mobile/presentation/controllers/telegram_link_controller.dart';

class _FakeService extends TelegramNotificationService {
  _FakeService({this.linkAfterChecks = 2});

  final int linkAfterChecks;
  int statusChecks = 0;

  @override
  Future<TelegramLinkToken> createLinkToken() async => const TelegramLinkToken(
    appLink: 'tg://resolve?domain=BantuSehatBot&start=link_abc',
    deepLink: 'https://t.me/BantuSehatBot?start=link_abc',
    expiresIn: 600,
  );

  @override
  Future<TelegramNotificationStatus> fetchStatus() async {
    statusChecks++;
    return TelegramNotificationStatus(
      hasPhoneNumber: false,
      timezone: 'Asia/Jakarta',
      botUsername: 'BantuSehatBot',
      isLinked: statusChecks > linkAfterChecks,
      notificationsEnabled: statusChecks > linkAfterChecks,
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const fast = Duration(milliseconds: 10);

  test('membuka tautan aplikasi lalu memantau sampai terhubung', () async {
    final opened = <Uri>[];
    final service = _FakeService(linkAfterChecks: 2);
    final controller = TelegramLinkController(
      service: service,
      openUrl: (uri) async {
        opened.add(uri);
        return true;
      },
      pollInterval: fast,
    );
    addTearDown(controller.dispose);

    await controller.start();

    expect(opened.single.scheme, 'tg');
    expect(controller.state, TelegramLinkState.linked);
    expect(service.statusChecks, greaterThan(2));
  });

  test('bila aplikasi Telegram tidak terbuka, pakai tautan https', () async {
    final opened = <Uri>[];
    final controller = TelegramLinkController(
      service: _FakeService(),
      openUrl: (uri) async {
        opened.add(uri);
        return uri.scheme == 'https';
      },
      pollInterval: fast,
    );
    addTearDown(controller.dispose);

    await controller.start();

    expect(opened.map((u) => u.scheme), ['tg', 'https']);
  });

  test('tidak pernah membuka halaman pengaturan web', () async {
    final opened = <Uri>[];
    final controller = TelegramLinkController(
      service: _FakeService(),
      openUrl: (uri) async {
        opened.add(uri);
        return true;
      },
      pollInterval: fast,
    );
    addTearDown(controller.dispose);

    await controller.start();

    expect(opened.where((u) => u.path.contains('pengaturan')), isEmpty);
  });

  test('batas waktu habis: minta coba lagi, bukan terus memantau', () async {
    final controller = TelegramLinkController(
      service: _FakeService(linkAfterChecks: 1 << 30),
      openUrl: (_) async => true,
      pollInterval: fast,
      timeout: const Duration(milliseconds: 60),
    );
    addTearDown(controller.dispose);

    await controller.start();

    expect(controller.state, TelegramLinkState.timedOut);
  });

  test('kembali ke aplikasi memicu pengecekan status segera', () async {
    final service = _FakeService(linkAfterChecks: 1 << 30);
    final controller = TelegramLinkController(
      service: service,
      openUrl: (_) async => true,
      pollInterval: const Duration(seconds: 5),
      timeout: const Duration(seconds: 30),
    );
    addTearDown(controller.dispose);

    final running = controller.start();
    await Future<void>.delayed(const Duration(milliseconds: 20));
    final before = service.statusChecks;
    await controller.onAppResumed();
    expect(service.statusChecks, before + 1);
    controller.cancel();
    await running;
  });
}
