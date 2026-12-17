class InterviewEvidence {
  const InterviewEvidence({
    required this.title,
    required this.version,
    required this.basis,
    required this.inputs,
    required this.rationale,
    required this.limit,
    required this.sources,
  });

  final String title;
  final String version;
  final String basis;
  final String inputs;
  final String rationale;
  final String limit;
  final List<InterviewEvidenceSource> sources;
}

class InterviewEvidenceSource {
  const InterviewEvidenceSource({
    required this.title,
    required this.href,
    required this.summary,
    required this.type,
  });

  final String title;
  final String href;
  final String summary;
  final String type;
}
