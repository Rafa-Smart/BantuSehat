import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/security/biometric_authenticator.dart';
import 'package:healty_mobile/core/security/cooldown_guard.dart';
import 'package:healty_mobile/core/security/passcode_hasher.dart';
import 'package:healty_mobile/data/auth/auth_session_store.dart';
import 'package:healty_mobile/data/security/app_lock_store.dart';
import 'package:healty_mobile/domain/repositories/i_app_lock_store.dart';
import 'package:healty_mobile/presentation/security/app_lock_controller.dart';

class _FakeBio implements BiometricAuthenticator {
  _FakeBio({this.passes = true});
  bool available = true;
  bool passes;
  int prompts = 0;

  @override
  Future<bool> isAvailable() async => available;

  @override
  Future<bool> authenticate(String reason) async {
    prompts++;
    return passes;
  }
}

AppLockController _make(
  MemoryAuthSessionStore mem,
  _FakeBio bio, {
  DateTime Function()? clock,
}) => AppLockController(
  store: AppLockStore(mem),
  biometric: bio,
  hasher: const PasscodeHasher(iterations: 50),
  cooldown: CooldownGuard('t', clock: () => 1000),
  graceAfterBackground: const Duration(seconds: 30),
  clock: clock,
);

void main() {
  test('hash berbeda per garam dan verifikasi benar/salah', () {
    const h = PasscodeHasher(iterations: 50);
    final salt = h.newSalt();
    final hash = h.hash('rahasia-1', salt);
    expect(h.verify('rahasia-1', salt: salt, expected: hash), isTrue);
    expect(h.verify('rahasia-2', salt: salt, expected: hash), isFalse);
    expect(h.hash('rahasia-1', h.newSalt()), isNot(hash));
    expect(validateAppPasscode('abc'), isNotNull);
    expect(validateAppPasscode('aaaaaaa'), isNotNull);
    expect(validateAppPasscode('benar-123'), isNull);
  });

  test(
    'aktifkan, kunci saat dibuka ulang, dan buka dengan kata sandi',
    () async {
      final mem = MemoryAuthSessionStore();
      final first = _make(mem, _FakeBio());
      await first.load();
      expect(first.locked, isFalse);
      expect(await first.enable('benar-123'), isNull);
      expect(mem.toString(), isNotNull);

      final reopened = _make(mem, _FakeBio());
      await reopened.load();
      expect(reopened.locked, isTrue);
      expect(
        (await reopened.unlockWithPasscode('salah-123')).outcome,
        UnlockOutcome.wrongPasscode,
      );
      expect(reopened.locked, isTrue);
      expect(
        (await reopened.unlockWithPasscode('benar-123')).outcome,
        UnlockOutcome.success,
      );
      expect(reopened.locked, isFalse);
    },
  );

  test('salah terus-menerus memicu kunci waktu bertingkat', () async {
    final mem = MemoryAuthSessionStore();
    final c = _make(mem, _FakeBio());
    await c.load();
    await c.enable('benar-123');
    c.lockNow();
    for (var i = 0; i < 5; i++) {
      expect(
        (await c.unlockWithPasscode('salah-123')).outcome,
        UnlockOutcome.wrongPasscode,
      );
    }
    final blocked = await c.unlockWithPasscode('benar-123');
    expect(blocked.outcome, UnlockOutcome.coolingDown);
    expect(blocked.wait, const Duration(seconds: 30));
    expect(c.locked, isTrue);
  });

  test(
    'sidik jari: wajib lolos pindai untuk diaktifkan dan bisa membuka kunci',
    () async {
      final mem = MemoryAuthSessionStore();
      final bio = _FakeBio(passes: false);
      final c = _make(mem, bio);
      await c.load();
      await c.enable('benar-123');
      expect(await c.setBiometric(true), isFalse);
      bio.passes = true;
      expect(await c.setBiometric(true), isTrue);
      c.lockNow();
      expect(await c.unlockWithBiometric(), isTrue);
      expect(c.locked, isFalse);
    },
  );

  test('sidik jari dimatikan otomatis bila sensor/terdaftar hilang', () async {
    final mem = MemoryAuthSessionStore();
    final bio = _FakeBio();
    final c = _make(mem, bio);
    await c.load();
    await c.enable('benar-123');
    await c.setBiometric(true);
    bio.available = false;
    final again = _make(mem, bio);
    await again.load();
    expect(again.config.biometric, isFalse);
    expect(again.enabled, isTrue);
  });

  test('ganti dan matikan kata sandi wajib kata sandi lama', () async {
    final mem = MemoryAuthSessionStore();
    final c = _make(mem, _FakeBio());
    await c.load();
    await c.enable('benar-123');
    expect(
      (await c.changePasscode('salah-123', 'baru-4567')).outcome,
      UnlockOutcome.wrongPasscode,
    );
    expect(
      (await c.changePasscode('benar-123', 'baru-4567')).outcome,
      UnlockOutcome.success,
    );
    expect((await c.disable('benar-123')).outcome, UnlockOutcome.wrongPasscode);
    expect((await c.disable('baru-4567')).outcome, UnlockOutcome.success);
    expect(c.enabled, isFalse);
    expect(
      await AppLockStore(mem).load(),
      isA<AppLockConfig>().having((x) => x.enabled, 'enabled', false),
    );
  });

  test(
    'mengunci hanya setelah di latar belakang melewati masa tenggang',
    () async {
      var now = DateTime(2026, 1, 1, 10);
      final c = _make(MemoryAuthSessionStore(), _FakeBio(), clock: () => now);
      await c.load();
      await c.enable('benar-123');
      c.onBackgrounded();
      now = now.add(const Duration(seconds: 10));
      c.onResumed();
      expect(c.locked, isFalse);
      c.onBackgrounded();
      now = now.add(const Duration(seconds: 45));
      c.onResumed();
      expect(c.locked, isTrue);
    },
  );
}
