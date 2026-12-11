// Titik rakit akun sisi klien (login, OAuth, multi-akun). Hanya re-export; tidak ada instance baru.
export {
  AccountSessionUnavailableError,
  buildGoogleOAuthUrl,
  consumeOAuthNextPath,
  deletePatientAccount,
  getAccountLabelFromServer,
  getCurrentAccountFromServer,
  removeStoredAccountOnServer,
  requestPasswordRecovery,
  sanitizeRelativeRedirectPath,
  signInWithEmail,
  signOutPatient,
  signUpWithEmail,
  switchActiveAccountOnServer,
  updateAccountLabelOnServer,
} from '@/data/auth/auth-client';
export { MultiAccountVault, saveOAuthSessionToVault } from '@/data/auth/multi-account-vault';
