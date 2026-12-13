import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/soap_record_extras_mapper.dart';

List<String> _strings(Object? v) => v is List ? v.whereType<String>().toList() : [];

void main() {
  test('maps plain summary and basis, drops malformed rows', () {
    final extras = mapSoapRecordExtras({
      'entries': [
        {
          'entry_id': 'e1',
          'plain_summary': ' Catatan ini disusun dari 1 sumber. ',
          'basis': [
            {
              'label': 'Wawancara AI (skrining)',
              'title': 'Skrining',
              'reason': 'Anda menjawab pertanyaan.',
              'taken': ['Demam 2 hari', 5],
              'affects': ['Keluhan (S)'],
              'limits': [],
            },
            {'label': '', 'reason': 'tanpa label'},
            'bukan objek',
          ],
        },
        {'entry_id': 'legacy'},
      ],
    }, stringify: _strings);

    final entry = extras.entries.first;
    expect(entry.plainSummary, 'Catatan ini disusun dari 1 sumber.');
    expect(entry.basis, hasLength(1));
    expect(entry.basis.first.taken, ['Demam 2 hari']);
    expect(entry.basis.first.limits, isEmpty);

    final legacy = extras.entries.last;
    expect(legacy.plainSummary, '');
    expect(legacy.basis, isEmpty);
  });
}
