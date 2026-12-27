import '../entities/soap_entity.dart';
import 'patient_scan_summary_mapper.dart';

String _text(Object? value) => value is String ? value.trim() : '';

/// Tanya-jawab wawancara; baris tanpa pertanyaan dibuang.
List<SoapQaEntity> mapSoapQa(Object? raw) {
  if (raw is! List) return const [];
  return List.unmodifiable(
    raw
        .whereType<Map>()
        .map(
          (row) => SoapQaEntity(
            question: _text(row['question']),
            answer: _text(row['answer']),
          ),
        )
        .where((item) => item.question.isNotEmpty),
  );
}

/// Hasil pemeriksaan terstruktur; entri tanpa judul dibuang, tidak dikarang.
List<SoapExamEntity> mapSoapExams(Object? raw) {
  if (raw is! List) return const [];
  return List.unmodifiable(
    raw
        .whereType<Map>()
        .map(
          (row) => SoapExamEntity(
            title: _text(row['title']),
            sourceType: _text(row['source_type']),
            capturedAt: _text(row['captured_at']),
            status: _text(row['status']).isEmpty
                ? 'info'
                : _text(row['status']),
            lines: [
              if (row['lines'] is List)
                for (final line in row['lines'] as List)
                  if (_text(line).isNotEmpty) _text(line),
            ],
            metrics: [
              if (row['metrics'] is List)
                for (final metric in (row['metrics'] as List).whereType<Map>())
                  if (_text(metric['label']).isNotEmpty)
                    SoapExamMetricEntity(
                      label: _text(metric['label']),
                      value: _text(metric['value']),
                    ),
            ],
            answerSheet: mapSoapAnswerSheet(row['answer_sheet']),
            plain: mapPatientScanSummary(row['plain']),
            imageUrl: _text(row['image_url']),
            labRows: _mapLabRows(row['lab_rows']),
          ),
        )
        .where((entry) => entry.title.isNotEmpty),
  );
}

/// Rincian butir tes; bagian tanpa judul, kolom, atau baris dibuang.
List<SoapAnswerSectionEntity> mapSoapAnswerSheet(Object? raw) {
  if (raw is! List) return const [];
  return List.unmodifiable(
    [
      for (final section in raw.whereType<Map>())
        if (_text(section['title']).isNotEmpty &&
            section['columns'] is List &&
            section['rows'] is List)
          SoapAnswerSectionEntity(
            title: _text(section['title']),
            columns: [for (final c in section['columns'] as List) _text(c)],
            rows: [
              for (final row in (section['rows'] as List).whereType<List>())
                [for (final cell in row) _text(cell)],
            ],
          ),
    ].where((s) => s.columns.isNotEmpty && s.rows.isNotEmpty),
  );
}

List<String> mapEditedSections(Object? raw) =>
    raw is List ? List.unmodifiable(raw.whereType<String>()) : const [];

SoapSubjectiveEntity withSubjectiveExtras(
  SoapSubjectiveEntity base,
  Map<String, dynamic> raw,
) => SoapSubjectiveEntity(
  chiefComplaint: base.chiefComplaint,
  durationDays: base.durationDays,
  painScale: base.painScale,
  consultationSummary: base.consultationSummary,
  sourceKind: _text(raw['source_kind']),
  qa: mapSoapQa(raw['qa']),
  complaintPending: raw['complaint_pending'] == true,
);

SoapObjectiveEntity withObjectiveExtras(
  SoapObjectiveEntity base,
  Map<String, dynamic> raw,
) => SoapObjectiveEntity(
  labFindings: base.labFindings,
  skinFindings: base.skinFindings,
  woundFindings: base.woundFindings,
  summary: base.summary,
  structured: mapSoapExams(raw['structured']),
  overview: _mapOverview(raw['overview']),
  omittedReason: _text(raw['omitted_reason']),
  notes: _text(raw['notes']),
);

List<SoapLabRowEntity> _mapLabRows(Object? raw) {
  if (raw is! List) return const [];
  return List.unmodifiable([
    for (final row in raw.whereType<Map>())
      if (_text(row['name']).isNotEmpty)
        SoapLabRowEntity(
          name: _text(row['name']),
          value: row['value'] is num ? '${row['value']}' : _text(row['value']),
          unit: _text(row['unit']),
          ref: _text(row['ref']),
          statusLabel: _text(row['status_label']),
          level: _text(row['level']).isEmpty ? 'info' : _text(row['level']),
        ),
  ]);
}

List<SoapOverviewItemEntity> _mapOverview(Object? raw) {
  if (raw is! List) return const [];
  return List.unmodifiable([
    for (final row in raw.whereType<Map>())
      if (_text(row['text']).isNotEmpty)
        SoapOverviewItemEntity(
          title: _text(row['title']),
          level: _text(row['level']).isEmpty ? 'info' : _text(row['level']),
          text: _text(row['text']),
        ),
  ]);
}
