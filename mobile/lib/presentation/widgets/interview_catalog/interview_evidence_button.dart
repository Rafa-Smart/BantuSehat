import 'package:flutter/material.dart';

import '../evidence/evidence_bottom_sheet.dart';
import 'interview_evidence_sheet.dart';

class InterviewEvidenceButton extends StatelessWidget {
  const InterviewEvidenceButton({
    super.key,
    required String this.moduleId,
    required String this.moduleTitle,
    this.moduleVersion,
    this.whyAsked,
  });

  const InterviewEvidenceButton.overview({super.key})
    : moduleId = null,
      moduleTitle = null,
      moduleVersion = null,
      whyAsked = null;

  final String? moduleId;
  final String? moduleTitle;
  final String? moduleVersion;
  final String? whyAsked;

  @override
  Widget build(BuildContext context) => EvidenceButton(
    tooltip: moduleTitle == null
        ? 'Dasar Wawancara AI'
        : 'Rujukan ${moduleTitle!}',
    sheetBuilder: (_) => InterviewEvidenceSheet(
      moduleId: moduleId,
      moduleTitle: moduleTitle,
      moduleVersion: moduleVersion,
      whyAsked: whyAsked,
    ),
  );
}
