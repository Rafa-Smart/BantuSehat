import 'package:flutter/material.dart';

import '../../../domain/entities/soap_entity.dart';
import '../../../domain/repositories/i_soap_edit_repository.dart';
import '../../controllers/soap_edit_controller.dart';
import 'soap_edit_actions.dart';

/// Alur ubah per bagian S/O/A/P: tampilkan dialog, lalu simpan ke server.
Future<void> editSoapSubjective(
  BuildContext context,
  SoapEditController ctrl,
  SoapRecordEntity record,
) async {
  final s = record.subjective;
  final values = await showSoapEditDialog(
    context,
    title: 'Ubah keluhan',
    fields: [
      SoapEditField(
        'complaint',
        'Keluhan utama',
        s.complaintPending ? '' : s.chiefComplaint,
      ),
      SoapEditField(
        'history',
        'Riwayat / ringkasan',
        s.consultationSummary ?? '',
      ),
    ],
  );
  if (values == null) return;
  await ctrl.save(
    record.recordId,
    SoapSectionEdits(
      chiefComplaint: values['complaint'],
      historyOfPresentIllness: values['history'],
    ),
  );
}

Future<void> editSoapObjective(
  BuildContext context,
  SoapEditController ctrl,
  SoapRecordEntity record,
) async {
  final values = await showSoapEditDialog(
    context,
    title: 'Ubah catatan pemeriksaan',
    fields: [
      SoapEditField(
        'notes',
        'Catatan pemeriksaan',
        record.objective.notes,
        lines: 4,
      ),
    ],
  );
  if (values == null) return;
  await ctrl.save(
    record.recordId,
    SoapSectionEdits(objectiveNotes: values['notes']),
  );
}

Future<void> editSoapAssessment(
  BuildContext context,
  SoapEditController ctrl,
  SoapRecordEntity record,
) async {
  final values = await showSoapEditDialog(
    context,
    title: 'Ubah kesimpulan',
    fields: [
      SoapEditField(
        'summary',
        'Kesimpulan',
        record.assessment.clinicalImpression,
        lines: 5,
      ),
    ],
  );
  if (values == null) return;
  await ctrl.save(
    record.recordId,
    SoapSectionEdits(clinicalSummary: values['summary']),
  );
}

Future<void> editSoapPlan(
  BuildContext context,
  SoapEditController ctrl,
  SoapRecordEntity record,
) async {
  final values = await showSoapEditDialog(
    context,
    title: 'Ubah rencana',
    fields: [
      SoapEditField(
        'lines',
        'Langkah perawatan (satu per baris)',
        record.plan.firstAidAction,
        lines: 4,
      ),
      SoapEditField(
        'doctor',
        'Catatan untuk dokter / rujukan',
        record.plan.referralRecommendation,
      ),
    ],
  );
  if (values == null) return;
  final lines = (values['lines'] ?? '')
      .split('\n')
      .map((l) => l.trim())
      .where((l) => l.isNotEmpty)
      .toList();
  await ctrl.save(
    record.recordId,
    SoapSectionEdits(planLines: lines, doctorInstructions: values['doctor']),
  );
}
