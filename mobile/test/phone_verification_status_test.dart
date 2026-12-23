import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/phone_verification_status.dart';

void main() {
  test('nomor dicek hanya setelah 8 digit', () {
    expect(isPhoneCandidate('0812345'), isFalse);
    expect(isPhoneCandidate('08123456'), isTrue);
    expect(isPhoneCandidate('+62 812-3456'), isTrue);
  });

  test('teks setiap status sama dengan versi web', () {
    expect(phoneVerificationCopy(PhoneVerificationState.verified),
        contains('sudah terverifikasi'));
    expect(phoneVerificationCopy(PhoneVerificationState.unverified),
        contains('belum terverifikasi'));
    expect(phoneVerificationCopy(PhoneVerificationState.error),
        contains('belum bisa diperiksa'));
    expect(phoneVerificationCopy(PhoneVerificationState.idle), isEmpty);
  });
}
