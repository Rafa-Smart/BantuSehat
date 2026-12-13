import { describe, it } from 'vitest';
import * as composition from '@/composition/reminders';
import * as localStore from '@/data/reminders/local-reminder-store';
import * as cloudSync from '@/data/reminders/reminder-cloud-sync';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

const SOURCES: readonly ReexportSource[] = [
  [localStore, ['readAdherenceLogs', 'readPatientReminders', 'scheduleLocalReminder', 'writeAdherenceLogs', 'writePatientReminders']],
  [cloudSync, ['syncRemindersWithCloud', 'updateCloudDoseState']],
];

describe('composition pengingat', () => {
  it('meneruskan ekspor data pengingat yang sama persis', () => {
    expectSameExports(composition, SOURCES);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, SOURCES);
  });
});
