// Ratchet arsitektur: pelanggaran yang sudah ada saat gate dipasang (Task 1 rencana clean architecture web).
// Entri hanya boleh dihapus atau dikecilkan. Pelanggaran baru, entri yang bertambah panjang,
// dan entri stale membuat scripts/check-architecture.mjs gagal.

// Impor lapisan terlarang yang masih ada: path file -> spec import.
export const IMPORT_ALLOWLIST = {};

// Fungsi di atas 150 baris: src/<path>::<nama> -> panjang saat ini.
export const FUNCTION_LENGTH_ALLOWLIST = {
  'src/app/panduan/page.tsx::PanduanPage': 333,
  'src/domain/soap/soap-preview-parser.ts::parseSoapPreviewResponse': 196,
  'src/presentation/astigmatism/astigmatism-screen.tsx::AstigmatismScreen': 417,
  'src/presentation/auth/login-form.tsx::LoginForm': 375,
  'src/presentation/auth/reset-password-form.tsx::ResetPasswordForm': 164,
  'src/presentation/chat/chat-follow-up-wizard.tsx::ChatFollowUpWizard': 214,
  'src/presentation/chat/radar-medicine-drawer.tsx::RadarMedicineDrawer': 230,
  'src/presentation/chat/reminder-suggestion-dialog.tsx::ReminderSuggestionDialog': 188,
  'src/presentation/color-vision/color-vision-screen.tsx::ColorVisionScreen': 282,
  'src/presentation/community/patient-consultations-screen.tsx::PatientConsultationsScreen': 209,
  'src/presentation/community/post-card.tsx::PostCard': 171,
  'src/presentation/components/focus-overlay-comparison-slider.tsx::FocusOverlayComparisonSlider': 184,
  'src/presentation/components/uikit-showcase-screen.tsx::UiKitShowcaseScreen': 251,
  'src/presentation/consent/consent-screen.tsx::ConsentScreen': 344,
  'src/presentation/hand-tremor/hand-tremor-history.tsx::HandTremorHistory': 200,
  'src/presentation/handshake/clinical-quick-sheet.tsx::ClinicalQuickSheet': 448,
  'src/presentation/handshake/prescription-form-modal.tsx::PrescriptionFormModal': 256,
  'src/presentation/handshake/web-qr-scanner-card.tsx::WebQrScannerCard': 250,
  'src/presentation/heart-rate/heart-rate-locked-view.tsx::HeartRateLockedView': 254,
  'src/presentation/home/home-reminder-card.tsx::HomeReminderCard': 162,
  'src/presentation/onboarding/bino-onboarding-experience.tsx::BinoOnboardingExperience': 289,
  'src/presentation/profile/medical-profile-form.tsx::MedicalProfileForm': 181,
  'src/presentation/profile/medical-profile-onboarding-wizard.tsx::MedicalProfileOnboardingWizard': 359,
  'src/presentation/radar/medicine-card.tsx::MedicineCard': 152,
  'src/presentation/radar/radar-screen.tsx::RadarScreen': 596,
  'src/presentation/scanner/derma-results-view.tsx::DermaResultsView': 227,
  'src/presentation/scanner/image-focus-editor.tsx::ImageFocusEditor': 179,
  'src/presentation/scanner/lab-results-view.tsx::LabResultsView': 173,
  'src/presentation/scanner/scanner-file-picker.tsx::ScannerFilePicker': 509,
  'src/presentation/scanner/scanner-hub-screen.tsx::ScannerHubScreen': 544,
  'src/presentation/scanner/wound-results-view.tsx::WoundResultsView': 285,
  'src/presentation/screening/components/screening-catalog-view.tsx::ScreeningCatalogView': 236,
  'src/presentation/screening/components/screening-history-detail-modal.tsx::ScreeningHistoryDetailModal': 187,
  'src/presentation/settings/settings-screen-container.tsx::SettingsScreenContainer': 157,
  'src/presentation/shell/adaptive-side-nav.tsx::AdaptiveSideNav': 154,
  'src/presentation/shell/app-shell.tsx::AppShell': 450,
  'src/presentation/soap/save-to-soap-dialog.tsx::SaveToSoapDialog': 346,
  'src/presentation/soap/shared-soap-screen.tsx::SharedSoapScreen': 173,
  'src/presentation/soap/soap-export-modal.tsx::SoapExportModal': 186,
  'src/presentation/soap/soap-screen.tsx::SoapScreen': 464,
  'src/presentation/visual-acuity/visual-acuity-screen.tsx::VisualAcuityScreen': 477,
};

// File di atas 400 baris: path file -> panjang saat ini.
export const FILE_LENGTH_ALLOWLIST = {
  'src/domain/entities/clinical-journey.ts': 426,
  'src/presentation/astigmatism/astigmatism-screen.tsx': 451,
  'src/presentation/auth/login-form.tsx': 405,
  'src/presentation/handshake/clinical-quick-sheet.tsx': 477,
  'src/presentation/onboarding/bino-onboarding-experience.tsx': 410,
  'src/presentation/profile/medical-profile-onboarding-wizard.tsx': 410,
  'src/presentation/radar/radar-screen.tsx': 636,
  'src/presentation/scanner/scanner-file-picker.tsx': 548,
  'src/presentation/scanner/scanner-hub-screen.tsx': 683,
  'src/presentation/shell/app-shell.tsx': 526,
  'src/presentation/soap/soap-screen.tsx': 559,
  'src/presentation/visual-acuity/visual-acuity-screen.tsx': 681,
};
