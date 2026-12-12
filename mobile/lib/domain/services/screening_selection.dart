/// Aturan pilihan ganda wawancara skrining.
const String screeningNoneValue = 'none';

/// Mengganti pilihan [value]: "tidak ada" membatalkan pilihan lain,
/// dan memilih gejala membatalkan "tidak ada".
List<String> toggleMultiValue(List<String> selected, String value) {
  if (selected.contains(value)) {
    return selected.where((item) => item != value).toList();
  }
  if (value == screeningNoneValue) {
    return const [screeningNoneValue];
  }
  return [
    ...selected.where((item) => item != screeningNoneValue),
    value,
  ];
}
