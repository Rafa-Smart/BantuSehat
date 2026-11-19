import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/clinical_citation_mapper.dart';

void main() {
  test('maps a complete citation from an official HTTPS source', () {
    final citation = mapClinicalCitation({
      'source_title': 'Panduan Kesehatan',
      'source_chapter': 'Bab 1',
      'page_number': 12,
      'source_url': 'https://jdih.kemkes.go.id/dokumen/panduan.pdf',
    });

    expect(citation.pageNumber, 12);
    expect(citation.sourceUrl, startsWith('https://jdih.kemkes.go.id/'));
  });

  test('keeps an official citation when the optional chapter is blank', () {
    final citation = mapClinicalCitation({
      'source_title': 'Panduan Kesehatan',
      'source_chapter': '',
      'page_number': 12,
      'source_url': 'https://jdih.kemkes.go.id/dokumen/panduan.pdf',
    });

    expect(citation.formatted, 'Panduan Kesehatan (Hal. 12)');
  });

  test('rejects malformed citations instead of inventing source details', () {
    expect(() => mapClinicalCitation('Kemenkes'), throwsFormatException);
    expect(
      () => mapClinicalCitation({
        'source_title': 'Panduan',
        'source_chapter': 'Bab 1',
        'source_url': 'https://jdih.kemkes.go.id/panduan',
      }),
      throwsFormatException,
    );
    expect(
      () => mapClinicalCitation({
        'source_title': 'Panduan',
        'source_chapter': 'Bab 1',
        'page_number': 1,
        'source_url': 'https://fake-kemkes.go.id/panduan',
      }),
      throwsFormatException,
    );
  });
}
