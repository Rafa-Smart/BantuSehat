/// Membaca angka ketikan pengguna: koma atau titik desimal, tanpa batas langkah
/// (setara `number-input.ts` web).
double? parseDecimalInput(String raw) {
  final text = raw.trim().replaceAll(',', '.');
  if (!RegExp(r'^\d+(\.\d+)?$').hasMatch(text)) return null;
  return double.tryParse(text);
}

/// Hasil pemeriksaan angka: nilai atau pesan galat berbahasa awam.
class NumberCheck {
  final double? value;
  final String? error;
  const NumberCheck.ok(double this.value) : error = null;
  const NumberCheck.fail(String this.error) : value = null;
}

NumberCheck checkNumber(
  String raw, {
  required String label,
  required String unit,
  required double min,
  required double max,
}) {
  if (raw.trim().isEmpty) return NumberCheck.fail('$label belum diisi.');
  final value = parseDecimalInput(raw);
  if (value == null) {
    return NumberCheck.fail('$label: tulis angka saja, misalnya 36,8.');
  }
  if (value < min || value > max) {
    return NumberCheck.fail(
      '$label harus antara $min dan $max $unit.'.replaceAll('.0 ', ' '),
    );
  }
  return NumberCheck.ok(value);
}
