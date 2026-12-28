// Titik rakit SOAP. Kelas diekspor (bukan instance) agar layar tetap membuat repositori/klien sendiri;
// `defaultSoapClient` adalah instance modul yang sama dari data.
export { clearPendingSoapToken, readPendingSoapToken, writePendingSoapToken } from '@/data/soap/pending-soap-share';
export { DefaultSoapClient, defaultSoapClient } from '@/data/soap/soap-client';
export {
  loadSoapHistoryRecord,
  loadSoapHistoryRecords,
  loadSoapHistorySummaries,
  recordLastSoapDate,
} from '@/data/soap/soap-history-client';
export { SoapGroupRepositoryImpl } from '@/data/soap/soap-group-repository-impl';
export { SoapRepositoryImpl } from '@/data/soap/soap-repository-impl';
export {
  createSoapShare,
  createSoapShareBundle,
  getDoctorSoapHistory,
  getSessionSoaps,
  getConsultationSoapHistory,
  getPatientSoapHistory,
  unsendSessionSoap,
  getSoapShareStatus,
  readSoapShare,
  readSoapShareBundle,
  revokeSoapShareBundle,
  revokeSoapShare,
  saveSessionSoap,
  saveSoapShare,
  saveSoapShareBundle,
  sendSessionSoap,
} from '@/data/soap/soap-sharing-client';
export { editSoapSections, regenerateSoapAssessment } from '@/data/soap/soap-edit-client';
export type { SoapSectionEdits } from '@/data/soap/soap-edit-client';
