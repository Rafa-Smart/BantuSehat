import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/soap_entity.dart';
import '../../domain/repositories/i_soap_edit_repository.dart';
import 'soap_repository_impl.dart';

class SoapEditRepositoryImpl implements ISoapEditRepository {
  SoapEditRepositoryImpl(this._client);

  final ApiClient _client;

  String get _base => '${ApiEndpoints.baseUrl}/soap/records';

  @override
  Future<SoapRecordEntity> editSections(
    String recordId,
    SoapSectionEdits edits,
  ) async {
    final body = <String, dynamic>{
      if (edits.chiefComplaint != null) 'chief_complaint': edits.chiefComplaint,
      if (edits.historyOfPresentIllness != null)
        'history_of_present_illness': edits.historyOfPresentIllness,
      if (edits.qa != null)
        'qa': [
          for (final item in edits.qa!)
            {'question': item.question, 'answer': item.answer},
        ],
      if (edits.objectiveNotes != null) 'objective_notes': edits.objectiveNotes,
      if (edits.objectiveStructured != null)
        'objective_structured': [
          for (final exam in edits.objectiveStructured!)
            {
              'title': exam.title,
              'source_type': exam.sourceType,
              'captured_at': exam.capturedAt,
              'status': exam.status,
              'lines': exam.lines,
              'metrics': [
                for (final m in exam.metrics)
                  {'label': m.label, 'value': m.value},
              ],
              if (exam.answerSheet.isNotEmpty)
                'answer_sheet': [
                  for (final section in exam.answerSheet)
                    {
                      'title': section.title,
                      'columns': section.columns,
                      'rows': section.rows,
                    },
                ],
            },
        ],
      if (edits.clinicalSummary != null)
        'clinical_summary': edits.clinicalSummary,
      if (edits.planLines != null) 'plan_lines': edits.planLines,
      if (edits.doctorInstructions != null)
        'doctor_instructions': edits.doctorInstructions,
    };
    final response = await _client.patch(
      '$_base/$recordId/sections',
      authenticated: true,
      body: body,
    );
    return _map(response);
  }

  @override
  Future<SoapRecordEntity> regenerateAssessment(String recordId) async {
    final response = await _client.post(
      '$_base/$recordId/regenerate-assessment',
      authenticated: true,
      body: const <String, dynamic>{},
    );
    return _map(response);
  }

  SoapRecordEntity _map(Object? response) {
    if (response is! Map<String, dynamic>) {
      throw const FormatException('Respons edit catatan tidak valid.');
    }
    return SoapRepositoryImpl.mapSavedRecord(response);
  }
}
