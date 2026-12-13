import 'dart:async';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/lab_entity.dart';
import 'package:healty_mobile/domain/entities/scanner_history_entity.dart';
import 'package:healty_mobile/domain/entities/skin_entity.dart';
import 'package:healty_mobile/domain/entities/wound_entity.dart';
import 'package:healty_mobile/domain/repositories/i_lab_repository.dart';
import 'package:healty_mobile/domain/repositories/i_skin_repository.dart';
import 'package:healty_mobile/domain/repositories/i_wound_repository.dart';
import 'package:healty_mobile/domain/usecases/analyze_lab_document_usecase.dart';
import 'package:healty_mobile/domain/usecases/analyze_skin_lesion_usecase.dart';
import 'package:healty_mobile/domain/usecases/analyze_wound_usecase.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

class _UnusedLabRepository implements ILabRepository {
  @override
  Future<LabScanResultEntity> uploadAndAnalyzeLabDocument({
    required File file,
    required String gender,
    int? patientAgeYears,
    String? consultationId,
  }) => throw UnimplementedError();
}

class _ControlledLabUseCase extends AnalyzeLabDocumentUseCase {
  _ControlledLabUseCase() : super(_UnusedLabRepository());

  final calls = <Completer<LabScanResultEntity>>[];

  @override
  Future<LabScanResultEntity> execute({
    required File file,
    required String gender,
    int? patientAgeYears,
    String? consultationId,
  }) {
    final completer = Completer<LabScanResultEntity>();
    calls.add(completer);
    return completer.future;
  }
}

class _UnusedSkinRepository implements ISkinRepository {
  @override
  Future<SkinScanResultEntity> uploadAndAnalyzeSkinLesion({
    required File file,
    String? patientNotes,
    bool? evolvingSigns,
    String? consultationId,
    bool includeProfile = false,
  }) => throw UnimplementedError();

  @override
  Future<List<SkinScanHistoryItem>> getHistory({int limit = 20}) async =>
      const [];
}

class _ControlledSkinUseCase extends AnalyzeSkinLesionUseCase {
  _ControlledSkinUseCase() : super(_UnusedSkinRepository());

  final calls = <Completer<SkinScanResultEntity>>[];

  @override
  Future<SkinScanResultEntity> execute({
    required File file,
    String? patientNotes,
    bool? evolvingSigns,
    String? consultationId,
    bool includeProfile = false,
  }) {
    final completer = Completer<SkinScanResultEntity>();
    calls.add(completer);
    return completer.future;
  }
}

class _UnusedWoundRepository implements IWoundRepository {
  @override
  Future<WoundScanResultEntity> uploadAndAnalyzeWound({
    required File file,
    String? patientNotes,
    String? consultationId,
    bool includeProfile = false,
  }) => throw UnimplementedError();

  @override
  Future<List<WoundScanHistoryItem>> getHistory({int limit = 20}) async =>
      const [];
}

class _ControlledWoundUseCase extends AnalyzeWoundUseCase {
  _ControlledWoundUseCase() : super(_UnusedWoundRepository());

  final calls = <Completer<WoundScanResultEntity>>[];

  @override
  Future<WoundScanResultEntity> execute({
    required File file,
    String? patientNotes,
    String? consultationId,
    bool includeProfile = false,
  }) {
    final completer = Completer<WoundScanResultEntity>();
    calls.add(completer);
    return completer.future;
  }
}

LabScanResultEntity _labResult(String id) => LabScanResultEntity(
  recordId: id,
  biomarkers: const [],
  hasPanicValues: false,
  panicAlerts: const [],
  summary: 'skrining selesai',
  citedGuidelines: const [],
);

SkinScanResultEntity _skinResult(String id) => SkinScanResultEntity(
  recordId: id,
  predictedClass: 'unknown',
  label: 'unknown',
  confidence: 0,
  abcde: const AbcdeCriteriaEntity(
    asymmetry: false,
    borderIrregularity: false,
    colorVariegation: false,
    positiveVisualFindings: 0,
  ),
  classProbabilities: const [],
  riskCategory: 'unknown',
  recommendation: 'minta penilaian tenaga kesehatan',
);

WoundScanResultEntity _woundResult(String id) => WoundScanResultEntity(
  recordId: id,
  woundType: 'unknown',
  label: 'unknown',
  healingPhase: null,
  estimatedHealingMinDays: null,
  estimatedHealingMaxDays: null,
  estimatedHealingDays: null,
  isInfected: false,
  tetanusRisk: false,
  emergencyLevel: 'green',
  firstAid: const WoundFirstAidGuidanceEntity(
    dos: ['bersihkan dengan air bersih'],
    donts: [],
    immediateCleanInstruction: 'bersihkan dengan air bersih',
  ),
  recommendation: 'minta penilaian bila luka memburuk',
);

void main() {
  test(
    'LabScan ignores late results and clears the previous result on retry',
    () async {
      final useCase = _ControlledLabUseCase();
      final state = HealtyAppState(labUseCase: useCase);
      addTearDown(state.dispose);

      state.setSelectedLabFile(File('/unused/lab-first.pdf'));
      final oldRequest = state.analyzeLabReport(gender: 'female');
      state.setSelectedLabFile(File('/unused/lab-second.pdf'));
      final latestRequest = state.analyzeLabReport(gender: 'female');

      useCase.calls[1].complete(_labResult('latest'));
      await latestRequest;
      useCase.calls[0].complete(_labResult('stale'));
      await oldRequest;
      expect(state.labResult?.recordId, 'latest');

      final retry = state.analyzeLabReport(gender: 'female');
      expect(state.labResult, isNull);
      useCase.calls[2].completeError(StateError('temporary failure'));
      await retry;
      expect(state.labResult, isNull);
      expect(state.labErrorMessage, isNotNull);
      expect(state.isScanningLab, isFalse);
    },
  );

  test(
    'DermaScan ignores late results and clears the previous result on retry',
    () async {
      final useCase = _ControlledSkinUseCase();
      final state = HealtyAppState(skinUseCase: useCase);
      addTearDown(state.dispose);

      state.setSelectedSkinFile(File('/unused/skin-first.jpg'));
      final oldRequest = state.analyzeSkinLesion();
      state.setSelectedSkinFile(File('/unused/skin-second.jpg'));
      final latestRequest = state.analyzeSkinLesion();

      useCase.calls[1].complete(_skinResult('latest'));
      await latestRequest;
      useCase.calls[0].complete(_skinResult('stale'));
      await oldRequest;
      expect(state.skinResult?.recordId, 'latest');

      final retry = state.analyzeSkinLesion();
      expect(state.skinResult, isNull);
      useCase.calls[2].completeError(StateError('temporary failure'));
      await retry;
      expect(state.skinResult, isNull);
      expect(state.skinErrorMessage, isNotNull);
      expect(state.isScanningSkin, isFalse);
    },
  );

  test(
    'WoundScan ignores late results and clears the previous result on retry',
    () async {
      final useCase = _ControlledWoundUseCase();
      final state = HealtyAppState(woundUseCase: useCase);
      addTearDown(state.dispose);

      state.setSelectedWoundFile(File('/unused/wound-first.jpg'));
      final oldRequest = state.analyzeWound();
      state.setSelectedWoundFile(File('/unused/wound-second.jpg'));
      final latestRequest = state.analyzeWound();

      useCase.calls[1].complete(_woundResult('latest'));
      await latestRequest;
      useCase.calls[0].complete(_woundResult('stale'));
      await oldRequest;
      expect(state.woundResult?.recordId, 'latest');

      final retry = state.analyzeWound();
      expect(state.woundResult, isNull);
      useCase.calls[2].completeError(StateError('temporary failure'));
      await retry;
      expect(state.woundResult, isNull);
      expect(state.woundErrorMessage, isNotNull);
      expect(state.isScanningWound, isFalse);
    },
  );
}
