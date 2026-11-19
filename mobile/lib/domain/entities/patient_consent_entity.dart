class PrivacyNoticeSection {
  final String heading;
  final String body;

  const PrivacyNoticeSection({required this.heading, required this.body});
}

class PatientConsentEntity {
  final bool accepted;
  final String noticeVersion;
  final String? acceptedAt;
  final String noticeTitle;
  final List<PrivacyNoticeSection> noticeSections;

  const PatientConsentEntity({
    required this.accepted,
    required this.noticeVersion,
    required this.acceptedAt,
    required this.noticeTitle,
    required this.noticeSections,
  });
}
