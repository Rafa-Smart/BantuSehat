// Harness characterization layar pengingat (Task 11). Mengunci SSR, tambah / ubah (toggle) / hapus pengingat,
// tandai minum (obat via cloud, perawatan luka via store lokal, duplikat, galat), koreksi dosis, tab statistik,
// Web Push (status, aktifkan, galat, tidak didukung), unduh .ics, toast 3 detik, serta pembersihan saat unmount
// (timer muat awal dan listener `healty:reminders-updated`).
//
// Fake perekam: store lokal (`@/data/reminders/local-reminder-store`, dengan event `healty:reminders-updated`
// seperti aslinya), sinkronisasi cloud (`reminder-cloud-sync`) dan klien web push. API browser (Notification,
// Blob, URL.createObjectURL, anchor.click, crypto.randomUUID) dipasang sebagai fake perekam SETELAH `setup()`.
import { fireEvent } from '@testing-library/react';
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';
import type { PatientAdherenceLog, PatientReminder } from '@/domain/entities/reminder';
import type { WebNotificationStatus } from '@/data/notifications/web-push-client';
import { freezeEnvironment } from './support/deterministic-env';
import { renderWithSteps, type StepRecorder } from './support/dom-steps';
import { createRecordingFake, type RecordedCall } from './support/recording-fake';
import { ScreenDriver } from './support/screen-driver';

export const calls: RecordedCall[] = [];

function log(fn: string, ...args: unknown[]): void {
  calls.push({ fn, args: args.map((a) => (a === undefined ? null : JSON.parse(JSON.stringify(a)))) });
}

// ----- keadaan skenario -----

interface ScenarioState {
  reminders: PatientReminder[];
  logs: PatientAdherenceLog[];
  /** Hasil `syncRemindersWithCloud`: daftar pengingat cloud, atau null (offline). */
  cloudResult: PatientReminder[] | null;
  cloudGate: Promise<void> | null;
  doseFailure: unknown;
  pushStatus: WebNotificationStatus | Error;
  pushUpdated: WebNotificationStatus;
  /** Penolakan `setWebNotificationsEnabled` (nilai apa pun, termasuk non-Error); null bila tidak gagal. */
  pushFailure: unknown;
  notification: 'unsupported' | NotificationPermission;
  uuidCounter: number;
}

const PUSH_OFF: WebNotificationStatus = {
  web_enabled: false,
  push_configured: true,
  native_enabled: false,
  has_web_subscription: false,
  this_browser_subscribed: false,
  vapid_public_key: 'vapid-key',
};
const PUSH_ON: WebNotificationStatus = { ...PUSH_OFF, web_enabled: true, has_web_subscription: true, this_browser_subscribed: true };

function freshState(): ScenarioState {
  return {
    reminders: [],
    logs: [],
    cloudResult: null,
    cloudGate: null,
    doseFailure: null,
    pushStatus: PUSH_OFF,
    pushUpdated: PUSH_ON,
    pushFailure: null,
    notification: 'default',
    uuidCounter: 0,
  };
}

let state = freshState();

function emitStoreChanged(): void {
  window.dispatchEvent(new CustomEvent('healty:reminders-updated'));
}

export const MED: PatientReminder = {
  id: 'rem-med',
  title: 'Amoxicillin 500mg',
  type: 'medication',
  times: ['02:00', '04:30', '06:00'],
  startDate: '2026-01-10',
  instructions: '1 tablet setelah makan',
  enabled: true,
  createdAtIso: '2026-01-10T01:00:00.000Z',
  updatedAtIso: '2026-01-10T01:00:00.000Z',
  source: 'manual',
};
export const WOUND: PatientReminder = {
  id: 'rem-wound',
  title: 'Ganti Kassa Luka',
  type: 'wound_care',
  times: ['03:00'],
  startDate: '2026-01-10',
  endDate: '2026-02-01',
  enabled: true,
  createdAtIso: '2026-01-10T01:00:00.000Z',
  source: 'wound_scan',
};
export const PAUSED: PatientReminder = {
  id: 'rem-paused',
  title: 'Vitamin D',
  type: 'medication',
  times: ['12:00', '12:00'],
  startDate: '2026-01-01',
  enabled: false,
  createdAtIso: '2026-01-01T01:00:00.000Z',
};
export const DELETED: PatientReminder = {
  id: 'rem-deleted',
  title: 'Sudah Dihapus',
  type: 'medication',
  times: ['09:00'],
  startDate: '2026-01-01',
  enabled: false,
  deletedAtIso: '2026-01-05T01:00:00.000Z',
  createdAtIso: '2026-01-01T01:00:00.000Z',
};

function takenLog(id: string, reminder: PatientReminder, date: string, time: string): PatientAdherenceLog {
  return { id, reminderId: reminder.id, reminderTitle: reminder.title, actionDateIso: date, actionTime: time, scheduledTime: time, status: 'taken' };
}

export const reminderStoreFake = createRecordingFake(
  'localStore',
  {
    readPatientReminders: (): PatientReminder[] => state.reminders.map((r) => ({ ...r })),
    readAdherenceLogs: (): PatientAdherenceLog[] => state.logs.map((l) => ({ ...l })),
    writePatientReminders: (reminders: PatientReminder[], _emitChange?: boolean): boolean => {
      state.reminders = reminders.map((r) => ({ ...r }));
      if (_emitChange !== false) emitStoreChanged();
      return true;
    },
    writeAdherenceLogs: (logs: PatientAdherenceLog[]): boolean => {
      state.logs = logs.map((l) => ({ ...l }));
      emitStoreChanged();
      return true;
    },
    scheduleLocalReminder: (_input: unknown): PatientReminder => MED,
  },
  calls,
);

export const cloudFake = createRecordingFake(
  'cloudSync',
  {
    syncRemindersWithCloud: async (): Promise<PatientReminder[] | null> => {
      if (state.cloudGate) await state.cloudGate;
      return state.cloudResult ? state.cloudResult.map((r) => ({ ...r })) : null;
    },
    updateCloudDoseState: async (reminderId: string, date: string, time: string, action: 'confirm' | 'correct'): Promise<void> => {
      if (state.doseFailure !== null) throw state.doseFailure;
      const reminder = state.reminders.find((r) => r.id === reminderId) ?? MED;
      if (action === 'confirm') {
        state.logs = [takenLog(`cloud-${action}-${time}`, reminder, date, time), ...state.logs];
      } else {
        state.logs = state.logs.filter((l) => !(l.reminderId === reminderId && l.actionDateIso === date && l.scheduledTime === time));
      }
      emitStoreChanged();
    },
  },
  calls,
);

export const webPushFake = createRecordingFake(
  'webPush',
  {
    getWebNotificationStatus: async (): Promise<WebNotificationStatus> => {
      // Microtask perekam: membuat urutan efek mount (izin Notification vs status push) teramati lewat urutan antrean microtask.
      queueMicrotask(() => log('webPush.getWebNotificationStatus.microtask'));
      if (state.pushStatus instanceof Error) throw state.pushStatus;
      return { ...state.pushStatus };
    },
    setWebNotificationsEnabled: async (_enabled: boolean, _publicKey: string): Promise<WebNotificationStatus> => {
      if (state.pushFailure !== null) throw state.pushFailure;
      return { ...state.pushUpdated };
    },
    testWebPushConnection: async (): Promise<void> => undefined,
  },
  calls,
);

// ----- fake API browser (dipasang setelah `setup`) -----

function installGlobals(): () => void {
  const globals = globalThis as unknown as Record<string, unknown>;
  const notificationDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'Notification');
  if (state.notification === 'unsupported') {
    delete globals.Notification;
  } else {
    const permission = state.notification;
    globals.Notification = {
      get permission() {
        log('Notification.permission');
        return permission;
      },
    };
  }
  const OriginalBlob = globalThis.Blob;
  globals.Blob = class RecordingBlob extends OriginalBlob {
    constructor(parts?: BlobPart[], options?: BlobPropertyBag) {
      super(parts, options);
      log('Blob', parts, options);
    }
  };
  const urlOriginals = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  URL.createObjectURL = () => {
    log('URL.createObjectURL');
    return 'blob:healty-ics';
  };
  URL.revokeObjectURL = (url: string) => {
    log('URL.revokeObjectURL', url);
  };
  const anchorClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function recordedClick(this: HTMLAnchorElement) {
    log('anchor.click', { href: this.href, download: this.download });
  };
  const uuid = vi.spyOn(crypto, 'randomUUID').mockImplementation((() => {
    state.uuidCounter += 1;
    return `uuid-${state.uuidCounter}`;
  }) as typeof crypto.randomUUID);
  return () => {
    uuid.mockRestore();
    HTMLAnchorElement.prototype.click = anchorClick;
    URL.createObjectURL = urlOriginals.create;
    URL.revokeObjectURL = urlOriginals.revoke;
    globals.Blob = OriginalBlob;
    if (notificationDescriptor) Object.defineProperty(globalThis, 'Notification', notificationDescriptor);
    else delete globals.Notification;
  };
}

// ----- driver -----

class Driver extends ScreenDriver {
  /** Jalankan timer 0 ms milik efek muat awal lalu rekam. */
  async mount(): Promise<void> {
    await this.advance(0, 'mount selesai');
  }

  async type(selector: string, value: string, label?: string): Promise<void> {
    await this.select(selector, value, label);
  }

  async openAdd(label?: string): Promise<void> {
    await this.clickStarting('+Tambah Pengingat', label);
  }

  async submit(label?: string): Promise<void> {
    const form = this.root.querySelector('form');
    if (!form) throw new Error('form tidak ada');
    await this.act(() => fireEvent.submit(form), label);
  }

  async toggle(index: number, label?: string): Promise<void> {
    const boxes = [...this.root.querySelectorAll('input[type="checkbox"]')];
    const box = boxes[index];
    if (!box) throw new Error(`checkbox #${index} tidak ada`);
    await this.act(() => fireEvent.click(box), label);
  }
}

// 12:00 WIB; jam lokal mesin uji (UTC) menjadi 05:00 sehingga slot 02:00 terlewat, 04:30 jatuh tempo, 06:00 akan datang.
const SCENARIO_NOW = new Date('2026-01-15T05:00:00Z');

const TITLE = 'input[placeholder^="Misal: Amoxicillin"]';
const INSTR = 'input[placeholder="Misal: 1 tablet setelah makan"]';
const TIME = 'input[type="time"]';

// ----- skenario -----

export interface Scenario {
  name: string;
  setup?: () => void;
  play: (d: Driver) => Promise<void>;
  /** Berjalan SETELAH unmount (jam palsu tetap aktif); apa pun yang terjadi dicatat di `calls` dan `post`. */
  afterUnmount?: () => Promise<void>;
}

let releaseCloud: () => void = () => undefined;

export const SCENARIOS: Scenario[] = [
  {
    name: 'SSR, daftar kosong, filter kategori, tab statistik kosong, dan modal tambah dibatalkan',
    play: async (d) => {
      await d.mount();
      await d.click('Obat (0)', 'filter obat');
      await d.click('Rawat Luka (0)', 'filter rawat luka');
      await d.click('Semua (0)', 'filter semua');
      await d.click('Statistik Kepatuhan', 'tab statistik kosong');
      await d.click('Jadwal Pengingat (0)', 'kembali ke jadwal');
      await d.openAdd( 'buka modal tambah');
      await d.click('Batal', 'batalkan modal');
      await d.openAdd( 'buka modal lagi');
      await d.click('✕', 'tutup modal dengan silang', 0);
    },
  },
  {
    name: 'muat awal dari store lokal, sinkron cloud menimpa, filter dan statistik berisi',
    setup: () => {
      state.reminders = [MED, WOUND, PAUSED, DELETED];
      state.logs = [takenLog('log-1', MED, '2026-01-15', '02:00'), takenLog('log-2', MED, '2026-01-14', '04:30')];
      state.cloudResult = [MED, { ...WOUND, title: 'Ganti Kassa (cloud)' }];
    },
    play: async (d) => {
      await d.mount();
      await d.click('Obat (1)', 'filter obat');
      await d.click('Rawat Luka (1)', 'filter rawat luka');
      await d.click('Semua (2)', 'filter semua');
      await d.click('Statistik Kepatuhan', 'tab statistik berisi');
    },
  },
  {
    name: 'muat awal tanpa log lokal dan tanpa hasil cloud',
    setup: () => {
      state.reminders = [MED, PAUSED];
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.click('Statistik Kepatuhan', 'tab statistik tanpa log');
    },
  },
  {
    name: 'tambah pengingat: judul kosong, jam ganda, hapus jam, kategori luka, simpan, lalu cloud menimpa',
    setup: () => {
      state.reminders = [MED];
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.openAdd( 'buka modal');
      await d.submit('kirim dengan judul kosong diabaikan');
      await d.type(TITLE, '   ', 'judul spasi saja');
      await d.submit('kirim judul spasi diabaikan');
      await d.type(TITLE, '  Ganti Perban  ', 'isi judul');
      await d.click('Rawat Luka', 'kategori rawat luka');
      await d.click('Obat Rutin', 'kategori obat', 0);
      await d.click('Rawat Luka', 'kategori rawat luka lagi', 0);
      await d.type(TIME, '14:30', 'pilih jam 14:30');
      await d.click('+ Tambah Jam', 'tambah jam');
      await d.click('+ Tambah Jam', 'jam ganda diabaikan');
      await d.type(TIME, '07:15', 'pilih jam 07:15');
      await d.click('+ Tambah Jam', 'tambah jam urut');
      await d.click('✕', 'hapus jam 07:15', 1);
      await d.click('✕', 'hapus jam 08:00', 1);
      await d.click('✕', 'hapus semua jam', 1);
      await d.type(INSTR, '  Ganti tiap pagi  ', 'isi instruksi');
      await d.emit('siapkan cloud menimpa', () => {
        state.cloudResult = [{ ...MED, title: 'Hasil cloud' }];
      });
      await d.submit('simpan pengingat tanpa jam, cloud menimpa');
    },
  },
  {
    name: 'tambah pengingat obat dengan dua jam dan tanpa instruksi lalu ubah (toggle) dan hapus',
    setup: () => {
      state.reminders = [];
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.openAdd( 'buka modal');
      await d.type(TITLE, 'Metformin', 'isi judul');
      await d.type(TIME, '20:00', 'jam malam');
      await d.click('+ Tambah Jam', 'tambah jam malam');
      await d.submit('simpan obat');
      await d.toggle(0, 'matikan pengingat');
      await d.toggle(0, 'nyalakan pengingat');
      await d.click('Hapus', 'hapus pengingat');
      await d.advance(2999, 'toast belum hilang');
      await d.advance(1, 'toast hilang');
    },
  },
  {
    name: 'tandai minum obat: berhasil, koreksi, dan galat Error serta non-Error pada tandai dan koreksi',
    setup: () => {
      state.reminders = [MED];
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.click('Sudah diminum', 'tandai 02:00 diminum', 0);
      await d.click('Koreksi', 'koreksi 02:00');
      await d.emit('siapkan dosis gagal Error', () => {
        state.doseFailure = new Error('Status dosis gagal disimpan.');
      });
      await d.click('Sudah diminum', 'tandai gagal Error', 0);
      await d.emit('siapkan dosis gagal non-Error', () => {
        state.doseFailure = 'ditolak';
      });
      await d.click('Sudah diminum', 'tandai gagal non-Error', 0);
      await d.emit('siapkan dosis pulih', () => {
        state.doseFailure = null;
      });
      await d.click('Sudah diminum', 'tandai ulang berhasil', 0);
      await d.emit('siapkan koreksi gagal Error', () => {
        state.doseFailure = new Error('Koreksi ditolak.');
      });
      await d.click('Koreksi', 'koreksi gagal Error', 0);
      await d.emit('siapkan koreksi gagal non-Error', () => {
        state.doseFailure = 42;
      });
      await d.click('Koreksi', 'koreksi gagal non-Error', 0);
    },
  },
  {
    name: 'perawatan luka lokal: tandai, koreksi, dan duplikat terdeteksi',
    setup: () => {
      state.reminders = [MED, WOUND];
      state.logs = [takenLog('seed', MED, '2026-01-15', '02:00')];
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.click('Sudah selesai', 'tandai luka selesai', 0);
      await d.click('Koreksi', 'koreksi luka', 1);
      await d.emit('log luka tercatat diam-diam', () => {
        state.logs = [takenLog('x', WOUND, '2026-01-15', '03:00'), ...state.logs];
      });
      await d.click('Sudah selesai', 'tandai luka duplikat terdeteksi', 0);
      await d.click('Statistik Kepatuhan', 'statistik setelah catatan');
    },
  },
  {
    name: 'log hari sebelumnya dan status bukan taken tidak dianggap duplikat; koreksi luka hanya menghapus hari ini',
    setup: () => {
      state.reminders = [MED, WOUND];
      state.logs = [
        takenLog('prev-med', MED, '2026-01-14', '02:00'),
        takenLog('prev-wound', WOUND, '2026-01-14', '03:00'),
        { ...takenLog('missed-med', MED, '2026-01-15', '04:30'), status: 'missed' },
      ];
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.click('Sudah diminum', 'tandai obat 02:00: log kemarin bukan duplikat', 0);
      await d.click('Sudah diminum', 'tandai obat 04:30: log missed bukan duplikat', 0);
      await d.click('Sudah selesai', 'tandai luka: log kemarin bukan duplikat', 0);
      await d.click('Koreksi', 'koreksi luka: hanya log hari ini dihapus', 2);
    },
  },
  {
    name: 'buka modal lagi setelah simpan: jam kembali ke bawaan',
    setup: () => {
      state.reminders = [];
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.openAdd('buka modal');
      await d.type(TITLE, 'Metformin', 'isi judul');
      await d.type(TIME, '20:00', 'jam malam');
      await d.click('+ Tambah Jam', 'tambah jam malam');
      await d.submit('simpan obat');
      await d.openAdd('buka modal lagi: formulir bersih');
    },
  },
  {
    name: 'obat sudah tercatat: klik tandai terdeteksi duplikat',
    setup: () => {
      state.reminders = [MED];
      state.logs = [];
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.emit('log diam-diam tercatat di store', () => {
        state.logs = [takenLog('hidden', state.reminders[0]!, '2026-01-15', '02:00')];
      });
      await d.click('Sudah diminum', 'tandai terdeteksi duplikat', 0);
      await d.advance(3000, 'toast hilang');
    },
  },
  {
    name: 'riwayat kepatuhan memuat sepuluh teratas dan listener pembaruan store',
    setup: () => {
      state.reminders = [MED];
      state.logs = Array.from({ length: 12 }, (_, i) => takenLog(`log-${i}`, MED, `2026-01-${String(14 - (i % 5)).padStart(2, '0')}`, `0${i % 9}:00`));
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.click('Statistik Kepatuhan', 'statistik dengan dua belas log');
      await d.emit('store berubah dari luar', () => {
        state.logs = [takenLog('luar', MED, '2026-01-15', '10:00')];
        emitStoreChanged();
      });
    },
  },
  {
    name: 'web push: status aktif, tombol nonaktif',
    setup: () => {
      state.pushStatus = PUSH_ON;
    },
    play: async (d) => {
      await d.mount();
      await d.click('Web Push Aktif', 'tombol tidak bisa diklik');
    },
  },
  {
    name: 'web push: aktifkan berhasil lalu toast hilang',
    play: async (d) => {
      await d.mount();
      await d.click('Aktifkan Web Push', 'aktifkan berhasil');
      await d.advance(3000, 'toast hilang');
    },
  },
  {
    name: 'web push: aktivasi gagal dengan Error',
    setup: () => {
      state.pushFailure = new Error('Izin notifikasi ditolak.');
    },
    play: async (d) => {
      await d.mount();
      await d.click('Aktifkan Web Push', 'aktivasi ditolak');
    },
  },
  {
    name: 'web push: status gagal dimuat, aktivasi gagal dengan pesan bawaan',
    setup: () => {
      state.pushStatus = new Error('status gagal');
    },
    play: async (d) => {
      await d.mount();
      await d.click('Aktifkan Web Push', 'aktifkan gagal Error status');
      await d.emit('status pulih, aktivasi gagal non-Error', () => {
        state.pushStatus = PUSH_OFF;
        state.pushFailure = 'bukan Error';
      });
      await d.click('Aktifkan Web Push', 'aktifkan non-Error ditolak');
    },
  },
  {
    name: 'web push: aktivasi menghasilkan belum berlangganan',
    setup: () => {
      state.pushUpdated = { ...PUSH_ON, this_browser_subscribed: false };
    },
    play: async (d) => {
      await d.mount();
      await d.click('Aktifkan Web Push', 'aktifkan tetapi belum berlangganan');
    },
  },
  {
    name: 'Notification tidak didukung',
    setup: () => {
      state.notification = 'unsupported';
    },
    play: async (d) => {
      await d.mount();
      await d.click('Notifikasi Tidak Didukung', 'tombol nonaktif');
    },
  },
  {
    name: 'unduh jadwal ics dengan pengingat aktif, berakhir, dan tanpa instruksi',
    setup: () => {
      state.reminders = [MED, { ...WOUND, instructions: 'a,b;c\\d\ne' }, PAUSED];
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.click('Unduh Jadwal (.ics)', 'unduh ics');
    },
  },
  {
    name: 'unduh ics tanpa pengingat',
    play: async (d) => {
      await d.mount();
      await d.click('Unduh Jadwal (.ics)', 'unduh ics kosong');
    },
  },
  {
    name: 'unmount sebelum muat awal: timer dan listener dibersihkan',
    setup: () => {
      state.reminders = [MED];
      state.logs = [takenLog('a', MED, '2026-01-15', '02:00')];
      state.cloudResult = [MED];
    },
    play: async (d) => {
      await d.emit('belum ada waktu berjalan', () => undefined);
    },
    afterUnmount: async () => {
      emitStoreChanged();
      await vi.advanceTimersByTimeAsync(10_000);
    },
  },
  {
    name: 'unmount saat sinkron cloud tertunda lalu dituntaskan',
    setup: () => {
      state.reminders = [MED];
      state.cloudResult = [{ ...MED, title: 'Cloud terlambat' }];
      state.cloudGate = new Promise<void>((resolve) => {
        releaseCloud = resolve;
      });
    },
    play: async (d) => {
      await d.mount();
    },
    afterUnmount: async () => {
      releaseCloud();
      emitStoreChanged();
      await vi.advanceTimersByTimeAsync(10);
    },
  },
  {
    name: 'unmount saat toast tampil: timer toast tetap berjalan',
    setup: () => {
      state.reminders = [MED];
      state.cloudResult = null;
    },
    play: async (d) => {
      await d.mount();
      await d.click('Hapus', 'hapus memunculkan toast');
    },
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(5000);
    },
  },
];

export interface ScenarioOutput {
  ssr: string;
  steps: StepRecorder['steps'];
  calls: RecordedCall[];
  storage: { local: Record<string, string>; session: Record<string, string> };
  /** Keadaan setelah unmount: timer palsu tertunda sebelum dan sesudah `afterUnmount`. */
  post: { timerCountAtUnmount: number; timerCount: number };
}

function dumpStorage(storage: Storage): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key !== null) out[key] = storage.getItem(key) ?? '';
  }
  return out;
}

const MAX_STEPS = 30;

export async function runScenario(Screen: ComponentType, scenario: Scenario): Promise<ScenarioOutput> {
  calls.length = 0;
  releaseCloud = () => undefined;
  state = freshState();
  reminderStoreFake.reset();
  cloudFake.reset();
  webPushFake.reset();
  window.localStorage.clear();
  window.sessionStorage.clear();
  const restore = freezeEnvironment();
  let restoreGlobals: (() => void) | null = null;
  let rec: StepRecorder | null = null;
  try {
    // `setup` lebih dulu: fake dan global yang bergantung padanya dipasang sebelum layar dirender.
    vi.setSystemTime(SCENARIO_NOW);
    scenario.setup?.();
    restoreGlobals = installGlobals();
    const ssr = renderToString(<Screen />);
    rec = renderWithSteps(<Screen />);
    await scenario.play(new Driver(rec));
    if (rec.steps.length > MAX_STEPS) throw new Error(`skenario "${scenario.name}" merekam ${rec.steps.length} langkah (maks ${MAX_STEPS})`);
    // Unmount adalah langkah akhir yang direkam: pembersihan masuk ke `calls`.
    const mounted = rec;
    log('harness.unmount');
    await mountedUnmount(mounted);
    const timerCountAtUnmount = vi.getTimerCount();
    await scenario.afterUnmount?.();
    return {
      ssr,
      steps: rec.steps,
      calls: [...calls],
      storage: { local: dumpStorage(window.localStorage), session: dumpStorage(window.sessionStorage) },
      post: { timerCountAtUnmount, timerCount: vi.getTimerCount() },
    };
  } finally {
    rec?.unmount();
    restoreGlobals?.();
    restore();
  }
}

async function mountedUnmount(mounted: StepRecorder): Promise<void> {
  const { act } = await import('@testing-library/react');
  await act(async () => {
    mounted.unmount();
  });
}
