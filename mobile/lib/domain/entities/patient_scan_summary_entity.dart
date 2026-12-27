/// Ringkasan hasil scan dalam bahasa awam (jawaban AI atau aturan sistem) dari `patient_summary` backend.
class PatientScanSummaryEntity {
  const PatientScanSummaryEntity({
    required this.headline,
    required this.level,
    required this.summary,
    required this.points,
    required this.actions,
    required this.warningSigns,
    required this.fromAi,
  });

  final String headline;
  final String level; // tenang | perhatian | segera
  final String summary;
  final List<PatientScanPointEntity> points;
  final List<String> actions;
  final List<String> warningSigns;
  final bool fromAi;
}

class PatientScanPointEntity {
  const PatientScanPointEntity({required this.title, required this.text});

  final String title;
  final String text;
}
