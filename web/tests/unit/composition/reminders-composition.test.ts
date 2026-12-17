import { describe, it } from 'vitest';
import * as composition from '@/composition/reminders';
import * as localStore from '@/data/reminders/local-reminder-store';
import * as cloudSync from '@/data/reminders/reminder-cloud-sync';
import * as markDose from '@/data/reminders/mark-dose-taken';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

const SOURCES: readonly ReexportSource[] = [
  [localStore, ['readAdherenceLogs', 'readPatientReminders', 'scheduleLocalReminder', 'writeAdherenceLogs', 'writePatientReminders']],
  [cloudSync, ['getReminderSyncStatus', 'syncRemindersWithCloud', 'updateCloudDoseState']],
  [markDose, ['markDoseTaken']],
];

describe('composition pengingat', () => {
  it('meneruskan ekspor data pengingat yang sama persis', () => {
    expectSameExports(composition, SOURCES);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, SOURCES);
  });
});
