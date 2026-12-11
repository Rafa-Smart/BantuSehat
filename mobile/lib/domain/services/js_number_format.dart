/// Menulis angka seperti template literal JavaScript (`${n}`):
/// bilangan bulat tanpa ".0" (126.0 → "126"), pecahan apa adanya.
String formatJsNumber(num value) {
  if (value.isFinite && value % 1 == 0 && value.abs() < 1e21) {
    return value.toInt().toString();
  }
  return value.toString();
}
