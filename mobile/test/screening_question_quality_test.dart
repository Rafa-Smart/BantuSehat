import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/screening_entities.dart';
import 'package:healty_mobile/domain/services/screening_selection.dart';

ScreeningQuestionEntity _question({
  String doctor = 'Pembeda klinis: apakah ada disuria?',
  String plain = 'Apakah terasa perih saat buang air kecil?',
}) => ScreeningQuestionEntity(
  id: 'q',
  textDoctorStyle: doctor,
  textPlain: plain,
  whyAsked: '',
  type: 'single',
  options: const [],
);

void main() {
  group('toggleMultiValue', () {
    test('memilih "tidak ada" membatalkan pilihan lain', () {
      expect(toggleMultiValue(['a', 'b'], 'none'), ['none']);
    });

    test('memilih gejala membatalkan "tidak ada"', () {
      expect(toggleMultiValue(['none'], 'a'), ['a']);
    });

    test('memilih ulang menghapus pilihan', () {
      expect(toggleMultiValue(['a', 'b'], 'a'), ['b']);
      expect(toggleMultiValue(['none'], 'none'), isEmpty);
    });
  });

  group('ScreeningQuestionEntity', () {
    test('headline memakai bahasa awam dan menampilkan istilah medis terpisah', () {
      final q = _question();
      expect(q.headline, 'Apakah terasa perih saat buang air kecil?');
      expect(q.hasPlainRewrite, isTrue);
    });

    test('headline jatuh ke teks dokter bila teks awam kosong atau sama', () {
      final empty = _question(plain: '');
      expect(empty.headline, empty.textDoctorStyle);
      expect(empty.hasPlainRewrite, isFalse);
      final same = _question(plain: 'Pembeda klinis: apakah ada disuria?');
      expect(same.hasPlainRewrite, isFalse);
    });

    test('membaca batas angka dari backend', () {
      final q = ScreeningQuestionEntity.fromJson({
        'id': 'fever_day',
        'type': 'number',
        'min': 1,
        'max': 14,
        'unit': 'hari',
        'options': <dynamic>[],
      });
      expect([q.minValue, q.maxValue, q.unit], [1, 14, 'hari']);
    });
  });
}
