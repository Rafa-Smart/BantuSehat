// Titik rakit scanner. Kelas diekspor (bukan instance) agar layar tetap membuat repositori sendiri.
export { ScannerRepositoryImpl } from '@/data/scanner/scanner-repository-impl';
export {
  buildEarlyDetectionChatHandoff,
  buildLabChatHandoff,
  buildSkinChatHandoff,
  buildWoundChatHandoff,
  consumeScanChatHandoff,
  writeScanChatHandoff,
  type ScanChatHandoff,
} from '@/data/scanner/scan-chat-handoff';
export {
  readScanProfilePreference,
  subscribeScanProfilePreference,
  writeScanProfilePreference,
} from '@/data/scanner/scan-profile-preference-storage';
