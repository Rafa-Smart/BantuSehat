import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/screening_entities.dart';
import 'package:healty_mobile/presentation/widgets/screening_trend_chart.dart';

ScreeningRecordEntity _buildRecord({
  required String id,
  required int score,
  required String riskLevel,
  required String createdAt,
}) {
  return ScreeningRecordEntity(
    id: id,
    userId: 'user-1',
    moduleId: 'hypertension',
    moduleTitle: 'Skrining Risiko Hipertensi',
    category: 'chronic',
    riskLevel: riskLevel,
    score: score,
    answers: const {},
    triggeredRules: const [],
    redFlags: const [],
    handoffTriggers: const [],
    title: 'Hasil Skrining',
    summary: 'Ringkasan skrining',
    nextSteps: const [],
    disclaimer: 'Disclaimer',
    createdAt: createdAt,
  );
}

void main() {
  group('ScreeningTrendChart parity widget', () {
    testWidgets('hides chart when fewer than 2 records exist', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ScreeningTrendChart(
              records: [
                _buildRecord(
                  id: 'r1',
                  score: 4,
                  riskLevel: 'low',
                  createdAt: '2026-11-28T08:00:00Z',
                ),
              ],
            ),
          ),
        ),
      );

      expect(find.text('Tren Skor Skrining Terbaru'), findsNothing);
    });

    testWidgets('renders trend chart and count when 2 or more records exist',
        (tester) async {
      final records = [
        _buildRecord(
          id: 'r3',
          score: 12,
          riskLevel: 'high',
          createdAt: '2026-11-28T10:00:00Z',
        ),
        _buildRecord(
          id: 'r2',
          score: 7,
          riskLevel: 'medium',
          createdAt: '2026-11-27T10:00:00Z',
        ),
        _buildRecord(
          id: 'r1',
          score: 3,
          riskLevel: 'low',
          createdAt: '2026-11-26T10:00:00Z',
        ),
      ];

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ScreeningTrendChart(records: records),
          ),
        ),
      );

      expect(find.text('Tren Skor Skrining Terbaru'), findsOneWidget);
      expect(find.text('3 pemeriksaan'), findsOneWidget);
      expect(
        find.descendant(
          of: find.byType(ScreeningTrendChart),
          matching: find.byType(CustomPaint),
        ),
        findsOneWidget,
      );
    });
  });
}
