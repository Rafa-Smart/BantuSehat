// Paritas aturan SOAP murni terhadap kontrak web (web/tests/contract/parity/soap-rules.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/repositories/soap_repository_impl.dart';
import 'package:healty_mobile/domain/entities/soap_entity.dart';
import 'package:healty_mobile/domain/services/soap_day_groups.dart';
import 'package:healty_mobile/domain/services/soap_group_rules.dart';
import 'package:healty_mobile/domain/services/soap_timeline.dart';

import 'parity_fixtures.dart';

String _dayKey(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

void main() {
  group('paritas soap_findings', () {
    for (final c in loadParityCases('soap_findings')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        Map<String, dynamic> result;
        try {
          result = {
            'lines': i['kind'] == 'skin'
                ? SoapRepositoryImpl.summarizeSkinFindings(i['value'])
                : SoapRepositoryImpl.summarizeWoundFindings(i['value']),
          };
        } on FormatException catch (e) {
          result = {'error': e.message};
        }
        expect(result, c.expected);
      });
    }
  });

  group('paritas soap_label_rules', () {
    for (final c in loadParityCases('soap_label_rules')) {
      test('${c.file}: ${c.description}', () {
        final value = (c.input as Map<String, dynamic>)['value'] as String;
        expect({
          'normalized': normalizeSoapLabel(value),
          'group_error': validateSoapGroupName(value),
          'title_error': validateSoapRecordTitle(value),
        }, c.expected);
      });
    }
  });

  group('paritas soap_source_label', () {
    for (final c in loadParityCases('soap_source_label')) {
      test('${c.file}: ${c.description}', () {
        final type = (c.input as Map<String, dynamic>)['source_type'] as String;
        expect({'label': soapSourceLabel(type)}, c.expected);
      });
    }
  });

  group('paritas soap_chat_selection', () {
    for (final c in loadParityCases('soap_chat_selection')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final current = (i['current'] as List).cast<String>();
        final id = i['id'] as String;
        final result = i['kind'] == 'group'
            ? toggleSoapGroupSelection(current, id)
            : toggleSoapRecordSelection(current, id);
        expect({'result': result}, c.expected);
      });
    }
  });

  group('paritas soap_day_groups', () {
    for (final c in loadParityCases('soap_day_groups')) {
      test('${c.file}: ${c.description}', () {
        final records = [
          for (final r in (c.input as Map<String, dynamic>)['records'] as List)
            SoapHistoryItemEntity(
              recordId: r['id'] as String,
              recordNumber: '',
              createdAt: r['created_at'] as String,
              chiefComplaint: '',
              clinicalSummary: '',
            ),
        ];
        expect({
          'groups': [
            for (final g in groupSoapHistoryByDay(records))
              {
                'day': g.day == null ? null : _dayKey(g.day!),
                'ids': [for (final r in g.items) r.recordId],
              },
          ],
        }, c.expected);
      });
    }
  });
}
