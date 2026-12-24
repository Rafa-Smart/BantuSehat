import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/di/service_locator.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/domain/entities/health_measurement_entity.dart';
import 'package:healty_mobile/domain/entities/screening_entities.dart';
import 'package:healty_mobile/domain/repositories/i_health_measurement_repository.dart';
import 'package:healty_mobile/domain/repositories/i_screening_repository.dart';
import 'package:healty_mobile/presentation/screens/early_detection_hub_screen.dart';
import 'package:healty_mobile/presentation/screens/early_detection_summary_screen.dart';
import 'package:healty_mobile/presentation/screens/screening_catalog_screen.dart';
import 'package:healty_mobile/presentation/screens/screening_interview_screen.dart';
import 'package:healty_mobile/presentation/screens/visual_acuity_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';
import 'package:healty_mobile/presentation/widgets/evidence/evidence_bottom_sheet.dart';
import 'package:healty_mobile/presentation/widgets/interview_catalog/interview_evidence_sheet.dart';

void main() {
  const whyAsked = 'Durasi membantu memahami perjalanan keluhan.';

  testWidgets(
    'catalog opens the 35 references and card evidence independently',
    (tester) async {
      final appState = _appState(tester);
      final catalog = await tester.runAsync(
        ServiceLocator.interviewEvidence.load,
      );
      expect(catalog, hasLength(35));
      await tester.pumpWidget(
        MaterialApp(home: ScreeningCatalogScreen(appState: appState)),
      );

      await tester.tap(find.byTooltip('Dasar Wawancara AI'));
      await tester.pumpAndSettle();
      expect(find.text('35 modul yang ditinjau'), findsOneWidget);

      await tester.tap(
        find.textContaining('Faktor Risiko Deteksi Dini Kanker'),
      );
      await tester.pumpAndSettle();
      expect(find.text('Batas interpretasi'), findsOneWidget);

      final sheet = find.byType(InterviewEvidenceSheet);
      Navigator.of(tester.element(sheet)).pop();
      await tester.pumpAndSettle();

      final cardButton = find.byTooltip('Rujukan Flu & Batuk');
      await tester.ensureVisible(cardButton);
      await tester.tap(cardButton);
      await tester.pumpAndSettle();
      expect(find.text('Data yang ditanyakan'), findsOneWidget);
      await _scrollToSource(tester, 'CDC · Manage Common Cold');
      expect(find.byType(ScreeningInterviewScreen), findsNothing);
    },
  );

  testWidgets(
    'interview explains its question and the result uses the saved version',
    (tester) async {
      final appState = _appState(
        tester,
        repository: _InterviewRepository(whyAsked),
      );
      await tester.runAsync(ServiceLocator.interviewEvidence.load);
      await tester.pumpWidget(
        MaterialApp(
          home: ScreeningInterviewScreen(
            appState: appState,
            moduleId: 'common_cold',
            moduleTitle: 'Batuk dan pilek',
            moduleVersion: '2.0.0',
          ),
        ),
      );
      await tester.pumpAndSettle();

      final infoButton = find.byTooltip('Rujukan Batuk dan pilek');
      await tester.tap(infoButton);
      await tester.pumpAndSettle();
      final sheet = find.byType(InterviewEvidenceSheet);
      expect(find.text('Mengapa pertanyaan ini muncul'), findsOneWidget);
      expect(
        find.descendant(of: sheet, matching: find.text(whyAsked)),
        findsOneWidget,
      );
      expect(find.text('Versi modul berbeda'), findsNothing);

      Navigator.of(tester.element(sheet)).pop();
      await tester.pumpAndSettle();
      await tester.tap(find.text('Dua hari'));
      await tester.pumpAndSettle();

      expect(find.text('Hasil Skrining'), findsOneWidget);
      await tester.tap(infoButton);
      await tester.pumpAndSettle();
      expect(find.text('Versi modul berbeda'), findsOneWidget);
      expect(find.textContaining('tercatat adalah 1.0.0'), findsOneWidget);
      expect(find.text('Mengapa pertanyaan ini muncul'), findsNothing);
    },
  );

  testWidgets(
    'Deteksi Dini card opens the method sheet without starting a test',
    (tester) async {
      final appState = _appState(tester);
      await tester.pumpWidget(
        MaterialApp(home: EarlyDetectionHubScreen(appState: appState)),
      );
      final infoButton = find.byTooltip(
        'Metode dan sumber Ketajaman Penglihatan (Adaptive Staircase)',
      );
      await tester.ensureVisible(infoButton);
      await tester.tap(infoButton);
      await tester.pumpAndSettle();

      expect(find.text('Ketajaman penglihatan'), findsOneWidget);
      expect(find.text('Batas hasil di BantuSehat'), findsOneWidget);
      await _scrollToSource(tester, 'Bailey dan Lovie, 1976');
      expect(find.byType(VisualAcuityScreen), findsNothing);
    },
  );

  testWidgets(
    'Deteksi Dini history cards open the matching instrument evidence',
    (tester) async {
      final appState = _appState(
        tester,
        measurements: _MeasurementRepository(),
      );
      await tester.pumpWidget(
        MaterialApp(home: EarlyDetectionSummaryScreen(appState: appState)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Metode dan sumber Detak Jantung'));
      await tester.pumpAndSettle();
      expect(find.text('Denyut nadi lewat kamera (PPG)'), findsOneWidget);
    },
  );
}

Future<void> _scrollToSource(WidgetTester tester, String title) async {
  final scrollable = find.descendant(
    of: find.byType(EvidenceBottomSheet),
    matching: find.byType(Scrollable),
  );
  await tester.scrollUntilVisible(
    find.text(title),
    150,
    scrollable: scrollable,
  );
  await tester.ensureVisible(find.text(title));
  await tester.pumpAndSettle();
  expect(find.text(title).hitTestable(), findsOneWidget);
}

HealtyAppState _appState(
  WidgetTester tester, {
  IScreeningRepository? repository,
  IHealthMeasurementRepository? measurements,
}) {
  tester.view.physicalSize = const Size(393, 880);
  tester.view.devicePixelRatio = 1;
  final appState = HealtyAppState(
    screeningRepository: repository,
    healthMeasurementRepository: measurements,
    accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
  );
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  addTearDown(appState.dispose);
  return appState;
}

class _InterviewRepository implements IScreeningRepository {
  _InterviewRepository(this.whyAsked);

  final String whyAsked;

  @override
  Future<ScreeningQuestionEntity?> getNextQuestion(
    String moduleId,
    Map<String, dynamic> answers,
  ) async => answers.isEmpty
      ? ScreeningQuestionEntity(
          id: 'duration',
          textDoctorStyle: 'Sudah berapa lama batuk?',
          textPlain: '',
          whyAsked: whyAsked,
          type: 'single',
          options: const [
            ScreeningOptionEntity(value: 'two', label: 'Dua hari'),
          ],
        )
      : null;

  @override
  Future<ScreeningEvaluationEntity> evaluateScreening(
    String moduleId,
    Map<String, dynamic> answers,
  ) async => ScreeningEvaluationEntity.fromJson({
    'module_id': moduleId,
    'module_version': '1.0.0',
    'title': 'Hasil wawancara',
  });

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _MeasurementRepository implements IHealthMeasurementRepository {
  @override
  Future<List<HealthMeasurementEntity>> getHistory({
    required String instrumentId,
    int limit = 50,
    int offset = 0,
  }) async => [
    if (instrumentId == 'heart_rate_ppg')
      HealthMeasurementEntity(
        id: 'pulse-test',
        instrumentId: instrumentId,
        sourceType: 'test',
        measuredAt: DateTime.utc(2026, 12, 15),
        qualityStatus: 'indicative',
        result: const {'bpm': 68},
      ),
  ];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
