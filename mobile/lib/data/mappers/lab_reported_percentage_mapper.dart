import '../../domain/entities/lab_entity.dart';

List<LabReportedPercentage> mapLabReportedPercentages(Object? raw) {
  const invalidFormat = FormatException(
    'Format persentase hasil LabScan tidak valid.',
  );
  if (raw == null) return const [];
  if (raw is! List) throw invalidFormat;

  return raw
      .map((item) {
        if (item is! Map<String, dynamic>) throw invalidFormat;
        final name = item['test_name'];
        final value = item['value'];
        if (name is! String ||
            name.trim().isEmpty ||
            value is! num ||
            !value.isFinite ||
            value < 0 ||
            value > 100) {
          throw invalidFormat;
        }
        return LabReportedPercentage(
          testName: name.trim(),
          value: value.toDouble(),
        );
      })
      .toList(growable: false);
}
