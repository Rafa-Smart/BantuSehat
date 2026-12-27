/// Sel nada pada lembar jawaban pendengaran: `tone:<Hz>:<right|left>:<dB relatif>`.
/// Nada tidak disimpan sebagai audio; tampilan dokter membangkitkannya lagi dari tiga angka ini
/// (sama dengan web `answer-tone.ts`).
class AnswerTone {
  const AnswerTone({required this.hz, required this.ear, required this.db});

  final int hz;
  final String ear;
  final double db;

  String get label =>
      '$hz Hz · telinga ${ear == 'right' ? 'kanan' : 'kiri'} · ${_fmt(db)} dB relatif';
}

String _fmt(double value) =>
    value == value.roundToDouble() ? '${value.toInt()}' : '$value';

String toneCell(int hz, String ear, double db) => 'tone:$hz:$ear:${_fmt(db)}';

final _toneCell = RegExp(
  r'^tone:(\d{2,5}):(right|left):(-?\d{1,3}(?:\.\d+)?)$',
);

AnswerTone? parseToneCell(String cell) {
  final m = _toneCell.firstMatch(cell);
  if (m == null) return null;
  return AnswerTone(
    hz: int.parse(m.group(1)!),
    ear: m.group(2)!,
    db: double.parse(m.group(3)!),
  );
}
