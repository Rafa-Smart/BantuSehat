import '../entities/interview_evidence.dart';

abstract interface class IInterviewEvidenceRepository {
  Future<Map<String, InterviewEvidence>> load();
}
