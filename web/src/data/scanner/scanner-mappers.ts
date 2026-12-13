// Barrel kompatibilitas: parser murni pindah ke domain/scanner, dipecah per jenis scan.
export { parseSkinScanHistory, parseWoundScanHistory } from '@/domain/scanner/scan-history-parsers';
export { parseLabScanResponse } from '@/domain/scanner/lab-scan-parser';
export { parseSkinScanResponse } from '@/domain/scanner/skin-scan-parser';
export { parseWoundScanResponse } from '@/domain/scanner/wound-scan-parser';
