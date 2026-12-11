// Titik rakit pengaturan akun pasien dan Telegram. Hanya re-export klien data.
export { deletePatientAccount, loadPatientDataCopy } from '@/data/settings/patient-account-client';
export {
  getTelegramStatus,
  linkTelegramAccount,
  sendTelegramTestMessage,
  setTelegramNotificationsEnabled,
  unlinkTelegramAccount,
  type TelegramNotificationStatus,
  type TelegramWidgetUser,
} from '@/data/settings/telegram-client';
