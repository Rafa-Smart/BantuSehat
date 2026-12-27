import 'answer_tone.dart';

/// Sel lembar jawaban yang berisi gambar kecil (data URI); sama dengan aturan backend dan web.
const imagePlaceholder = '[gambar]';

bool isAnswerImage(String cell) =>
    cell.startsWith('data:image/png;base64,') ||
    cell.startsWith('data:image/jpeg;base64,');

/// Teks untuk salin/ekspor polos: gambar tidak ikut, diganti penanda.
String cellText(String cell) {
  if (isAnswerImage(cell)) return imagePlaceholder;
  final tone = parseToneCell(cell);
  return tone == null ? cell : 'Nada ${tone.label}';
}
