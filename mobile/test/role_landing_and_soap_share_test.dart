import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/role_landing_resolver.dart';
import 'package:healty_mobile/domain/services/soap_share_token_parser.dart';

void main() {
  group('resolveRoleLanding', () {
    test('memetakan peran seperti resolveRoleLandingPath di web', () {
      expect(resolveRoleLanding('admin'), RoleLanding.admin);
      expect(resolveRoleLanding('doctor'), RoleLanding.doctor);
      expect(resolveRoleLanding('doctor_applicant'), RoleLanding.doctor);
      expect(resolveRoleLanding('patient'), RoleLanding.patient);
      expect(resolveRoleLanding(null), RoleLanding.patient);
      expect(resolveRoleLanding('apa-saja'), RoleLanding.patient);
    });
  });

  group('resolveEffectiveRole', () {
    test('pasien yang memilih dokter diperlakukan sebagai calon dokter', () {
      expect(
        resolveEffectiveRole('patient', wantsDoctor: true),
        'doctor_applicant',
      );
    });

    test('pasien tanpa niat dokter dan peran server lain tidak berubah', () {
      expect(resolveEffectiveRole('patient', wantsDoctor: false), 'patient');
      expect(resolveEffectiveRole('doctor', wantsDoctor: true), 'doctor');
      expect(
        resolveEffectiveRole('doctor_applicant', wantsDoctor: true),
        'doctor_applicant',
      );
      expect(resolveEffectiveRole('admin', wantsDoctor: true), 'admin');
    });
  });

  group('extractSoapShareToken', () {
    const token = 'abc_DEF-123456789xyz';

    test('mengambil token dari fragment tautan web', () {
      expect(
        extractSoapShareToken(
          'https://www.bantusehat.web.id/soap/share#token=$token',
        ),
        token,
      );
    });

    test('mengambil token dari query string', () {
      expect(
        extractSoapShareToken(
          'https://www.bantusehat.web.id/soap/share?token=$token',
        ),
        token,
      );
    });

    test('menerima token mentah', () {
      expect(extractSoapShareToken('  $token  '), token);
    });

    test('menolak input kosong atau tidak valid', () {
      expect(extractSoapShareToken(''), isNull);
      expect(extractSoapShareToken('bukan tautan'), isNull);
      expect(
        extractSoapShareToken('https://example.com/soap/share#token='),
        isNull,
      );
      expect(extractSoapShareToken('pendek'), isNull);
    });
  });
}
