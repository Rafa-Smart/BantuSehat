// Cermin api_endpoints.dart. Path relatif terhadap BFF_BASE.
export const BFF_BASE = '/api/healty';

export const ApiEndpoints = {
  health: '/health',
  triageEvaluate: '/triage/evaluate',
  triageChat: '/triage/chat',
  labScanText: '/lab/scan-text',
  labUploadDocument: '/lab/upload-doc',
  skinAnalyze: '/skin/analyze',
  skinHistory: '/skin/history',
  woundAnalyze: '/wound/analyze',
  woundHistory: '/wound/history',
  radarNearby: '/radar/nearby',
  radarGeocode: '/radar/geocode',
  pharmacySearch: '/pharmacy/search',
  soapPreview: '/soap/preview',
  soapExport: '/soap/export',
  reminderSync: '/reminders/sync',
  deleteMyAccount: '/auth/me',
  patientConsent: '/privacy/consent',
  withdrawPatientConsent: '/privacy/consent/withdraw',
  handshakeCreate: '/handshake/create',
  handshakeClaim: '/handshake/claim',
  handshakeComplete: '/handshake/complete',
  handshakeStatus: '/handshake/status',
  screeningModules: '/screening/modules',
  screeningHistory: '/screening/history',
} as const;
