import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../../domain/entities/interview_evidence.dart';
import '../../domain/repositories/i_interview_evidence_repository.dart';

class BundledInterviewEvidence implements IInterviewEvidenceRepository {
  static const _asset = 'assets/evidence/interview-evidence.json';
  Map<String, InterviewEvidence>? _catalog;
  Future<Map<String, InterviewEvidence>>? _pending;

  @override
  Future<Map<String, InterviewEvidence>> load() {
    final catalog = _catalog;
    if (catalog != null) return SynchronousFuture(catalog);
    return _pending ??= _loadAsset();
  }

  Future<Map<String, InterviewEvidence>> _loadAsset() async {
    try {
      final source = await rootBundle.loadString(_asset, cache: false);
      final json = jsonDecode(source) as Map<String, dynamic>;
      final catalog = Map<String, InterviewEvidence>.unmodifiable(
        json.map(
          (id, value) =>
              MapEntry(id, _readModule(value as Map<String, dynamic>)),
        ),
      );
      _catalog = catalog;
      return catalog;
    } finally {
      _pending = null;
    }
  }

  static InterviewEvidence _readModule(Map<String, dynamic> json) =>
      InterviewEvidence(
        title: json['title'] as String,
        version: json['version'] as String,
        basis: json['basis'] as String,
        inputs: json['inputs'] as String,
        rationale: json['rationale'] as String,
        limit: json['limit'] as String,
        sources: List<InterviewEvidenceSource>.unmodifiable(
          (json['sources'] as List<dynamic>).cast<Map<String, dynamic>>().map(
            _readSource,
          ),
        ),
      );

  static InterviewEvidenceSource _readSource(Map<String, dynamic> json) =>
      InterviewEvidenceSource(
        title: json['title'] as String,
        href: json['href'] as String,
        summary: json['summary'] as String,
        type: json['type'] as String,
      );
}
