/// Lembar jawaban deteksi dini: butir tes, jawaban pasien, dan hasilnya, agar dokter di SOAP
/// tahu asal angka. Kontrak sama dengan backend (`result.answer_sheet`) dan web.
class AnswerSheetSection {
  final String title;
  final List<String> columns;
  final List<List<String>> rows;

  const AnswerSheetSection({
    required this.title,
    required this.columns,
    required this.rows,
  });

  Map<String, Object> toJson() => {
    'title': title,
    'columns': columns,
    'rows': rows,
  };
}

const answerColumns = ['Butir', 'Ditampilkan', 'Jawaban pasien', 'Hasil'];

/// Bentuk JSON `{v: 1, sections: [...]}`; bagian tanpa baris dibuang.
Map<String, Object> buildAnswerSheet(List<AnswerSheetSection> sections) => {
  'v': 1,
  'sections': [
    for (final s in sections)
      if (s.rows.isNotEmpty) s.toJson(),
  ],
};

/// 'Benar' / 'Salah' untuk butir yang punya kunci jawaban.
String verdict(bool isCorrect) => isCorrect ? 'Benar' : 'Salah';

/// Jawaban kosong (dilewati / tidak terlihat) ditulis jelas, bukan sel kosong.
String answerText(Object? value, {String empty = 'Tidak terlihat'}) =>
    value == null || '$value'.isEmpty ? empty : '$value';

const _directionLabel = {
  'up': 'Atas',
  'right': 'Kanan',
  'down': 'Bawah',
  'left': 'Kiri',
};

/// Nama arah berbahasa Indonesia untuk jawaban tes berbasis arah.
String directionText(
  String? direction, {
  String empty = 'Tidak yakin / buram',
}) => direction == null ? empty : (_directionLabel[direction] ?? direction);

const observationColumns = ['Pertanyaan', 'Jawaban pasien'];

String yesNo(bool value) => value ? 'Ya' : 'Tidak';
