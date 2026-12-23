import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/data/mappers/medicine_recommendation_mapper.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/domain/entities/medicine_recommendation_entity.dart';
import 'package:healty_mobile/domain/repositories/i_medicine_recommendation_repository.dart';
import 'package:healty_mobile/domain/usecases/recommend_medicines_usecase.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';
import 'package:healty_mobile/presentation/widgets/medicine_recommendation_sheet.dart';

const _product = {
  'bpom_ref': 'EREG10019512600019.05',
  'name': 'Antasida',
  'source_url': 'https://cekbpom.pom.go.id/produk/EREG10019512600019/05/detail',
  'registration_expires_at': '2028-01-01',
};

Map<String, dynamic> _medicine({List<Object?>? products, String? sourceUrl}) =>
    {
      'ingredient': 'antasida',
      'matched_name': 'Antasida',
      'requires_prescription': false,
      'rationale': 'Membantu meredakan keluhan lambung.',
      'evidence_quote': 'antasida dapat meredakan keluhan nyeri ulu hati',
      'evidence_source_title': 'KMK 1186/2022',
      'evidence_source_url': sourceUrl ?? 'https://kemkes.go.id/kmk-1186',
      'products': products ?? [_product],
    };

class _FakeRepo implements IMedicineRecommendationRepository {
  _FakeRepo(this.result);
  final MedicineRecommendationEntity result;

  @override
  Future<MedicineRecommendationEntity> recommend(String question) async =>
      result;
}

ChatMessageEntity _ai({
  String urgency = 'green',
  bool isEmergency = false,
  bool crisis = false,
  List<ClinicalCitationEntity> citations = const [],
}) => ChatMessageEntity(
  id: 'm1',
  sender: 'ai',
  text: 'Jawaban',
  timestamp: DateTime(2026, 12, 21),
  urgency: TriageUrgencyLevel.fromString(urgency),
  isEmergency: isEmergency,
  crisisDetected: crisis,
  citations: citations,
);

ClinicalCitationEntity get _citation => const ClinicalCitationEntity(
  sourceTitle: 'KMK 1186/2022',
  sourceChapter: 'Dispepsia',
  pageNumber: 12,
  sourceUrl: 'https://kemkes.go.id/kmk-1186',
);

void main() {
  group('mapMedicineRecommendation', () {
    test('maps a grounded result and keeps only official BPOM products', () {
      final result = mapMedicineRecommendation({
        'status': 'ok',
        'recommendations': [
          _medicine(
            products: [
              _product,
              {
                ..._product,
                'source_url': 'https://evil.example/produk/EREG1.05/detail',
              },
            ],
          ),
        ],
      });
      expect(result.status, 'ok');
      expect(result.recommendations.single.products.length, 1);
      expect(
        result.recommendations.single.products.single.bpomRef,
        'EREG10019512600019.05',
      );
    });

    test('drops a medicine whose evidence link is not https', () {
      final result = mapMedicineRecommendation({
        'status': 'ok',
        'recommendations': [_medicine(sourceUrl: 'http://insecure.example')],
      });
      expect(result.recommendations, isEmpty);
    });

    test('rejects unknown status instead of guessing', () {
      expect(
        () => mapMedicineRecommendation({'status': 'maybe'}),
        throwsFormatException,
      );
      expect(
        () => mapMedicineRecommendation('bukan peta'),
        throwsFormatException,
      );
    });
  });

  group('canRecommendMedicine', () {
    test('allows only a cited, non-emergency AI answer when enabled', () {
      expect(
        canRecommendMedicine(_ai(citations: [_citation]), featureEnabled: true),
        isTrue,
      );
      expect(
        canRecommendMedicine(
          _ai(citations: [_citation]),
          featureEnabled: false,
        ),
        isFalse,
      );
      expect(canRecommendMedicine(_ai(), featureEnabled: true), isFalse);
      expect(
        canRecommendMedicine(
          _ai(citations: [_citation], isEmergency: true),
          featureEnabled: true,
        ),
        isFalse,
      );
      expect(
        canRecommendMedicine(
          _ai(citations: [_citation], crisis: true),
          featureEnabled: true,
        ),
        isFalse,
      );
      expect(
        canRecommendMedicine(
          _ai(citations: [_citation], urgency: 'red'),
          featureEnabled: true,
        ),
        isFalse,
      );
    });
  });

  group('RecommendMedicinesUseCase', () {
    test('short questions never reach the repository', () async {
      final useCase = RecommendMedicinesUseCase(
        _FakeRepo(const MedicineRecommendationEntity(status: 'ok')),
      );
      final result = await useCase.execute('ya');
      expect(result.status, 'no_evidence');
    });
  });

  testWidgets(
    'sheet shows an official card with the reminder action and no dosage',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final appState = HealtyAppState(
        accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
      );
      final result = mapMedicineRecommendation({
        'status': 'ok',
        'recommendations': [_medicine()],
      });

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: MedicineRecommendationSheet(
              appState: appState,
              question: 'perut nyeri',
              onRemind: (_) {},
              useCase: RecommendMedicinesUseCase(_FakeRepo(result)),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Antasida'), findsOneWidget);
      expect(find.text('Buat pengingat'), findsOneWidget);
      expect(find.textContaining('tidak memuat dosis'), findsOneWidget);
    },
  );

  testWidgets('sheet explains a blocked answer without showing medicines', (
    tester,
  ) async {
    final appState = HealtyAppState(
      accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
    );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: MedicineRecommendationSheet(
            appState: appState,
            question: 'nyeri dada',
            onRemind: (_) {},
            useCase: RecommendMedicinesUseCase(
              _FakeRepo(const MedicineRecommendationEntity(status: 'blocked')),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('tidak ditampilkan'), findsOneWidget);
    expect(find.text('Buat pengingat'), findsNothing);
  });
}
