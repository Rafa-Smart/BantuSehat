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
export { SoapRepositoryImpl } from '@/data/soap/soap-repository-impl';
export {
  createSoapShare,
  getDoctorSoapHistory,
  getSessionSoaps,
  getSoapShareStatus,
  readSoapShare,
  revokeSoapShare,
  saveSessionSoap,
  saveSoapShare,
  sendSessionSoap,
} from '@/data/soap/soap-sharing-client';
