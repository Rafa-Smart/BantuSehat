import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/screening_entities.dart';
import 'package:healty_mobile/domain/services/app_route_mapper.dart';

void main() {
  const record = ScreeningRecordEntity(
    id: 'rec-1',
    userId: 'u-1',
    moduleId: 'diabetes',
    moduleVersion: '2.0.0',
    moduleTitle: 'Diabetes Melitus',
    category: 'chronic',
    riskLevel: 'high',
    score: 7,
    answers: {'q1': 'ya'},
    triggeredRules: [],
    redFlags: ['Haus berlebih'],
    handoffTriggers: ['lab'],
    title: 'Risiko tinggi',
    summary: 'Perlu pemeriksaan gula darah.',
    nextSteps: ['Periksa gula darah puasa'],
    disclaimer: 'Bukan diagnosis.',
    createdAt: '2026-12-01T08:00:00Z',
  );

  test('rekam tersimpan menjadi hasil evaluasi dengan field yang sama', () {
    final eval = record.toEvaluation();
    expect(eval.moduleId, 'diabetes');
    expect(eval.moduleVersion, record.moduleVersion);
    expect(eval.riskLevel, 'high');
    expect(eval.score, 7);
    expect(eval.redFlags, ['Haus berlebih']);
    expect(eval.handoffTriggers, ['lab']);
    expect(eval.summary, 'Perlu pemeriksaan gula darah.');
    expect(eval.nextSteps, ['Periksa gula darah puasa']);
    expect(eval.disclaimer, 'Bukan diagnosis.');
  });

  test('deep link /app/skrining?record= membawa recordId ke tujuan', () {
    final dest = appDestinationFromHref('/app/skrining?record=rec-1');
    expect(dest.section, AppSection.screening);
    expect(dest.screeningRecordId, 'rec-1');
    expect(dest.screeningModule, isNull);
  });

  test('deep link /app/skrining?module= tetap membuka modul', () {
    final dest = appDestinationFromHref('/app/skrining?module=diabetes');
    expect(dest.screeningModule, 'diabetes');
    expect(dest.screeningRecordId, isNull);
  });
}
