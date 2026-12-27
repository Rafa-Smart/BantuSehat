import '../entities/soap_entity.dart';
import 'early_detection/answer_image.dart';
import 'early_detection/replay_sheet.dart';

/// Teks polos hasil pemeriksaan terstruktur, termasuk lembar jawaban penuh, untuk salin dan dokter.
/// Format sama dengan `formatSoapExamLines` di web.
List<String> formatSoapExamLines(List<SoapExamEntity> entries) => [
  for (final entry in entries) ...[
    '- ${entry.title}',
    for (final line in entry.lines) '    $line',
    for (final m in entry.metrics) '    ${m.label}: ${m.value}',
    for (final section in entry.answerSheet)
      if (!isReplaySection(section.title)) ...[
        '    ${section.title}:',
        '      ${section.columns.join(' | ')}',
        for (final row in section.rows)
          '      ${row.map(cellText).join(' | ')}',
      ],
  ],
];
