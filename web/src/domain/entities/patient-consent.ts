export interface PrivacyNoticeSection {
  heading: string;
  body: string;
}

export interface PatientConsent {
  accepted: boolean;
  noticeVersion: string;
  acceptedAt: string | null;
  noticeTitle: string;
  noticeSections: PrivacyNoticeSection[];
}
