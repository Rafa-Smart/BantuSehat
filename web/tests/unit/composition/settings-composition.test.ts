import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/settings';
import * as patientAccount from '@/data/settings/patient-account-client';
import * as telegram from '@/data/settings/telegram-client';

const FROM_PATIENT_ACCOUNT = ['deletePatientAccount', 'loadPatientDataCopy'] as const;
const FROM_TELEGRAM = [
  'getTelegramStatus',
  'linkTelegramAccount',
  'sendTelegramTestMessage',
  'setTelegramNotificationsEnabled',
  'unlinkTelegramAccount',
] as const;

describe('composition pengaturan', () => {
  it('meneruskan klien akun pasien yang sama persis', () => {
    for (const name of FROM_PATIENT_ACCOUNT) expect(composition[name], name).toBe(patientAccount[name]);
  });

  it('meneruskan klien Telegram yang sama persis', () => {
    for (const name of FROM_TELEGRAM) expect(composition[name], name).toBe(telegram[name]);
  });

  it('tidak mengekspor nama lain', () => {
    expect(Object.keys(composition).sort()).toEqual([...FROM_PATIENT_ACCOUNT, ...FROM_TELEGRAM].sort());
  });
});
