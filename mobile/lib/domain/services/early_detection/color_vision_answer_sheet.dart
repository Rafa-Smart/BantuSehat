import '../color_plate_generator.dart';
import 'answer_sheet.dart';

const _kindLabel = {
  PlateKind.control: 'Gambar kontrol',
  PlateKind.redGreen: 'Merah–hijau',
  PlateKind.protan: 'Protan (merah)',
  PlateKind.deutan: 'Deutan (hijau)',
  PlateKind.tritan: 'Tritan (biru–kuning)',
};

/// Satu baris per gambar: gambar kartu itu sendiri, angka yang tersembunyi, jawaban pasien, dan benar/salahnya.
Map<String, Object> buildColorVisionAnswerSheet(
  List<ColorPlate> plates,
  List<int?> answers, [
  List<String> images = const [],
]) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Jawaban per gambar',
    columns: const [
      'Butir',
      'Gambar yang dilihat',
      'Angka tersembunyi',
      'Jawaban pasien',
      'Hasil',
    ],
    rows: [
      for (var i = 0; i < plates.length; i++)
        [
          'Gambar ${i + 1} · ${_kindLabel[plates[i].kind]}',
          i < images.length ? images[i] : '',
          'Angka ${plates[i].digit}',
          answerText(i < answers.length ? answers[i] : null),
          verdict(i < answers.length && answers[i] == plates[i].digit),
        ],
    ],
  ),
]);
