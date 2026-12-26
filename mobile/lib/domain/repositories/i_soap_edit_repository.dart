import '../entities/soap_entity.dart';

/// Perubahan opsional per bagian catatan; null = tidak diubah.
class SoapSectionEdits {
  const SoapSectionEdits({
    this.chiefComplaint,
    this.historyOfPresentIllness,
    this.qa,
    this.objectiveNotes,
    this.objectiveStructured,
    this.clinicalSummary,
    this.planLines,
    this.doctorInstructions,
  });

  final String? chiefComplaint;
  final String? historyOfPresentIllness;
  final List<SoapQaEntity>? qa;
  final String? objectiveNotes;
  final List<SoapExamEntity>? objectiveStructured;
  final String? clinicalSummary;
  final List<String>? planLines;
  final String? doctorInstructions;
}

/// Kontrak edit isi catatan SOAP dan penyusunan ulang kesimpulan.
abstract interface class ISoapEditRepository {
  Future<SoapRecordEntity> editSections(
    String recordId,
    SoapSectionEdits edits,
  );

  Future<SoapRecordEntity> regenerateAssessment(String recordId);
}
