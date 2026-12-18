// Harness characterization layar pengaturan dan kartu Telegram (Task 11). Mengunci SSR, tab (termasuk hash URL),
// akun ganda (beralih tertunda, hapus, nama panggilan 32 karakter), kontras tinggi, unduh salinan rekam medis,
// hapus akun (konfirmasi, galat, batal), dan kartu Telegram (muat status, hubungkan lewat callback widget,
// jeda, tes, putus, galat Error dan non-Error, banner bot, serta pembersihan saat unmount).
//
// Fake perekam: klien Telegram, klien akun pasien, klien web push (kartu preferensi) dan klien profil medis
// (hanya galat). Handler props (onSwitchAccount dll.) juga merekam panggilannya. API browser (Blob, URL.createObjectURL,
// anchor.click, console) dipasang sebagai fake perekam SETELAH `setup()`.
import { act, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import type { ComponentType, ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';
import type { StoredAccountSession } from '@/domain/entities/multi-account';
import type { TelegramNotificationStatus, TelegramWidgetUser } from '@/data/settings/telegram-client';
import type { WebNotificationStatus, WebPushTestResult } from '@/data/notifications/web-push-client';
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
  /** Status Telegram untuk `getTelegramStatus`, atau penolakan (nilai apa pun). */
  telegramStatus: TelegramNotificationStatus;
  telegramStatusFailure: unknown;
  telegramStatusGate: Promise<void> | null;
  linkResult: TelegramNotificationStatus | null;
  linkFailure: unknown;
  linkGate: Promise<void> | null;
  toggleFailure: unknown;
  testFailure: unknown;
  testGate: Promise<void> | null;
  unlinkFailure: unknown;
  copyFailure: unknown;
  deleteFailure: unknown;
  deleteGate: Promise<void> | null;
  switchGate: Promise<void> | null;
  nicknameGate: Promise<void> | null;
  deleteHandlerGate: Promise<void> | null;
}

export const STATUS_UNLINKED: TelegramNotificationStatus = {
  phone_number: null,
  has_phone_number: false,
  timezone: 'Asia/Jakarta',
  bot_username: 'BantuSehatBot',
  bot_configured: true,
  bot_identity_checked: true,
  bot_identity_valid: true,
  is_linked: false,
  telegram_username: null,
  telegram_first_name: null,
  telegram_notifications_enabled: false,
  telegram_linked_at: null,
};
export const STATUS_LINKED: TelegramNotificationStatus = {
  ...STATUS_UNLINKED,
  phone_number: '+628123456789',
  has_phone_number: true,
  is_linked: true,
  telegram_username: 'budi_s',
  telegram_first_name: 'Budi',
  telegram_notifications_enabled: true,
  telegram_linked_at: '2026-01-10T01:00:00.000Z',
};
const WIDGET_USER: TelegramWidgetUser = { id: 1234, first_name: 'Budi', username: 'budi_s', auth_date: 1_768_000_000, hash: 'abc123' };

function freshState(): ScenarioState {
  return {
    telegramStatus: STATUS_UNLINKED,
    telegramStatusFailure: null,
    telegramStatusGate: null,
    linkResult: { ...STATUS_LINKED, welcome_sent: true },
    linkFailure: null,
    linkGate: null,
    toggleFailure: null,
    testFailure: null,
    testGate: null,
    unlinkFailure: null,
    copyFailure: null,
    deleteFailure: null,
    deleteGate: null,
    switchGate: null,
    nicknameGate: null,
    deleteHandlerGate: null,
  };
}

let state = freshState();

export const telegramFake = createRecordingFake(
  'telegram',
  {
    getTelegramStatus: async (): Promise<TelegramNotificationStatus> => {
      if (state.telegramStatusGate) await state.telegramStatusGate;
      if (state.telegramStatusFailure !== null) throw state.telegramStatusFailure;
      return { ...state.telegramStatus };
    },
    saveTelegramPhone: async (_phone: string): Promise<TelegramNotificationStatus> => ({ ...state.telegramStatus }),
    linkTelegramAccount: async (_user: TelegramWidgetUser): Promise<TelegramNotificationStatus> => {
      if (state.linkGate) await state.linkGate;
      if (state.linkFailure !== null) throw state.linkFailure;
      return { ...(state.linkResult ?? STATUS_LINKED) };
    },
    setTelegramNotificationsEnabled: async (enabled: boolean): Promise<TelegramNotificationStatus> => {
      if (state.toggleFailure !== null) throw state.toggleFailure;
      return { ...STATUS_LINKED, telegram_notifications_enabled: enabled };
    },
    unlinkTelegramAccount: async (): Promise<TelegramNotificationStatus> => {
      if (state.unlinkFailure !== null) throw state.unlinkFailure;
      return { ...STATUS_UNLINKED };
    },
    sendTelegramTestMessage: async (): Promise<{ ok: boolean; message_id?: number }> => {
      if (state.testGate) await state.testGate;
      if (state.testFailure !== null) throw state.testFailure;
      return { ok: true, message_id: 7 };
    },
  },
  calls,
);

export const accountFake = createRecordingFake(
  'patientAccount',
  {
    loadPatientDataCopy: async (): Promise<{ chat: unknown; screening: unknown }> => {
      if (state.copyFailure !== null) throw state.copyFailure;
      return { chat: [{ id: 'c1', text: 'halo' }], screening: { count: 2 } };
    },
    deletePatientAccount: async (): Promise<void> => {
      if (state.deleteGate) await state.deleteGate;
      if (state.deleteFailure !== null) throw state.deleteFailure;
    },
  },
  calls,
);

const PUSH_OFF: WebNotificationStatus = {
  web_enabled: false,
  push_configured: true,
  native_enabled: false,
  has_web_subscription: false,
  this_browser_subscribed: false,
  vapid_public_key: 'vapid-key',
};

export const webPushFake = createRecordingFake(
  'webPush',
  {
    getWebNotificationStatus: async (): Promise<WebNotificationStatus> => ({ ...PUSH_OFF }),
    enableWebPush: async (_publicKey: string): Promise<WebNotificationStatus> => ({ ...PUSH_OFF }),
    disableWebPush: async (): Promise<WebNotificationStatus> => ({ ...PUSH_OFF }),
    sendWebPushTest: async (): Promise<WebPushTestResult> => ({ ok: true, sent: 1, failed: 0 }),
  },
  calls,
);

export const profileFake = createRecordingFake(
  'profile',
  {
    getMedicalProfile: async (): Promise<never> => {
      throw new Error('Profil medis belum dapat dimuat.');
    },
    skipMedicalProfileOnboarding: async (): Promise<void> => undefined,
    suggestMedicalTerms: async (): Promise<string[]> => [],
    updateMedicalProfile: async (): Promise<never> => {
      throw new Error('tidak dipakai');
    },
  },
  calls,
);

// ----- fake API browser (dipasang setelah `setup`) -----

function installGlobals(): () => void {
  const globals = globalThis as unknown as Record<string, unknown>;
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
    return 'blob:healty-copy';
  };
  URL.revokeObjectURL = (url: string) => {
    log('URL.revokeObjectURL', url);
  };
  const anchorClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function recordedClick(this: HTMLAnchorElement) {
    log('anchor.click', { href: this.href, download: this.download });
  };
  // Skrip widget Telegram tidak boleh dimuat dari jaringan: happy-dom menganggap pemuatan yang dinonaktifkan sebagai sukses.
  const happySettings = (window as unknown as { happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean } } }).happyDOM.settings;
  const previousLoading = happySettings.handleDisabledFileLoadingAsSuccess;
  happySettings.handleDisabledFileLoadingAsSuccess = true;
  const info = vi.spyOn(console, 'info').mockImplementation((...args: unknown[]) => log('console.info', ...args));
  const error = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => log('console.error', ...args));
  return () => {
    info.mockRestore();
    error.mockRestore();
    happySettings.handleDisabledFileLoadingAsSuccess = previousLoading;
    HTMLAnchorElement.prototype.click = anchorClick;
    URL.createObjectURL = urlOriginals.create;
    URL.revokeObjectURL = urlOriginals.revoke;
    globals.Blob = OriginalBlob;
    delete (window as { onBantuSehatTelegramAuth?: unknown }).onBantuSehatTelegramAuth;
    window.location.hash = '';
  };
}

// ----- komponen dan props -----

export interface Components {
  SettingsScreen: ComponentType<Record<string, unknown>>;
  TelegramReminderCard: ComponentType<Record<string, unknown>>;
}

/** Pembungkus yang mengganti prop `skipInitialFetch` lewat tombol, agar efek ambil status berjalan ulang pada instance yang sama. */
export function SkipFetchToggle({ Card }: { Card: ComponentType<Record<string, unknown>> }): ReactElement {
  const [skip, setSkip] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setSkip((prev) => !prev)}>
        ganti-skip
      </button>
      <Card skipInitialFetch={skip} />
    </div>
  );
}

export const ACCOUNT_A: StoredAccountSession = {
  userId: 'user-a',
  email: 'ani@keluarga.id',
  displayName: 'Ani Wulandari',
  provider: 'google',
  avatarUrl: 'https://example.test/ani.png',
  lastActiveAt: '2026-01-14T03:00:00.000Z',
};
export const ACCOUNT_B: StoredAccountSession = {
  userId: 'user-b',
  email: 'budi@keluarga.id',
  displayName: 'Budi Santoso',
  provider: 'email',
  lastActiveAt: '2026-01-13T03:00:00.000Z',
};
export const ACCOUNT_C: StoredAccountSession = {
  userId: 'user-c',
  email: 'citra@keluarga.id',
  displayName: 'Citra Dewi',
  nickname: 'Ibu',
  avatarUrl: 'https://example.test/citra.png',
  provider: 'google',
  lastActiveAt: '2026-01-12T03:00:00.000Z',
};

/** Props berisi handler perekam; `gates` menunda handler async sampai skenario melepasnya. */
function recordingProps(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    initialAccount: ACCOUNT_A,
    accounts: [ACCOUNT_A, ACCOUNT_B, ACCOUNT_C],
    onSwitchAccount: async (userId: string) => {
      log('props.onSwitchAccount', userId);
      if (state.switchGate) await state.switchGate;
    },
    onAddGoogleAccount: () => log('props.onAddGoogleAccount'),
    onRemoveAccount: (userId: string) => log('props.onRemoveAccount', userId),
    onSetAccountNickname: async (userId: string, nickname: string) => {
      log('props.onSetAccountNickname', userId, nickname);
      if (state.nicknameGate) await state.nicknameGate;
    },
    onLogout: () => log('props.onLogout'),
    onLogoutAll: () => log('props.onLogoutAll'),
    onDeleteAccount: async () => {
      log('props.onDeleteAccount');
      if (state.deleteHandlerGate) await state.deleteHandlerGate;
    },
    onToggleHighContrast: () => log('props.onToggleHighContrast'),
    ...extra,
  };
}

// ----- driver -----

class Driver extends ScreenDriver {
  async mount(): Promise<void> {
    await this.advance(0, 'mount selesai');
  }

  async tab(name: string, label?: string): Promise<void> {
    const found = [...this.root.querySelectorAll('[role="tab"]')].find((t) => (t.textContent ?? '').trim() === name);
    if (!found) throw new Error(`tab "${name}" tidak ada`);
    await this.act(() => fireEvent.click(found), label);
  }

  async type(selector: string, value: string, label?: string): Promise<void> {
    await this.select(selector, value, label);
  }

  /** Memanggil callback global yang dipasang widget Telegram (seperti skrip resmi Telegram). */
  async telegramAuth(label?: string): Promise<void> {
    const callback = (window as unknown as { onBantuSehatTelegramAuth?: (user: TelegramWidgetUser) => void }).onBantuSehatTelegramAuth;
    if (!callback) throw new Error('callback widget Telegram tidak terpasang');
    await this.act(() => callback(WIDGET_USER), label);
  }

  async switchToggle(label?: string): Promise<void> {
    const found = this.root.querySelector('[role="switch"]');
    if (!found) throw new Error('switch tidak ada');
    await this.act(() => fireEvent.click(found), label);
  }
}

function gate(assign: (release: () => void) => void): Promise<void> {
  return new Promise<void>((resolve) => assign(resolve));
}

let release: Record<string, () => void> = {};

function hold(name: string, key: keyof ScenarioState): void {
  (state as unknown as Record<string, unknown>)[key] = gate((resolve) => {
    release[name] = resolve;
  });
}

const NICK_INPUT = 'input[aria-label="Nama panggilan akun"]';
const CONFIRM_INPUT = 'input[placeholder="HAPUS AKUN"]';

// ----- skenario -----

export interface Scenario {
  name: string;
  setup?: () => void;
  element: (c: Components) => ReactElement;
  play: (d: Driver) => Promise<void>;
  /** Berjalan SETELAH unmount (jam palsu tetap aktif); apa pun yang terjadi dicatat di `calls` dan `post`. */
  afterUnmount?: () => Promise<void>;
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'tab akun: beralih akun tertunda, hapus akun, tautan Google, dan keluar',
    setup: () => hold('switch', 'switchGate'),
    element: (c) => <c.SettingsScreen {...recordingProps()} />,
    play: async (d) => {
      await d.mount();
      await d.click('Beralih', 'beralih ke akun kedua (tertunda)', 0);
      await d.emit('lepas beralih', () => release.switch!());
      await d.clickLabel('Hapus Budi Santoso', 'hapus akun kedua dari perangkat');
      await d.clickLabel('Hapus Ibu', 'hapus akun nama panggilan');
      await d.click('+ Tambahkan Akun Google', 'tambah akun dari hero', 0);
      await d.click('+ Tambahkan Akun Google', 'tambah akun dari vault', 1);
      await d.click('Keluar dari Akun Ini', 'keluar akun ini');
      await d.click('Keluar dari Semua Akun di Perangkat', 'keluar semua akun');
    },
  },
  {
    name: 'tab akun: nama panggilan (potong 32 karakter, tertunda, batal, ubah)',
    setup: () => hold('nickname', 'nicknameGate'),
    element: (c) => <c.SettingsScreen {...recordingProps()} />,
    play: async (d) => {
      await d.mount();
      await d.click('Beri nama panggilan', 'buka editor akun pertama', 0);
      await d.type(NICK_INPUT, 'Ayah dari anak-anak yang sangat panjang sekali namanya', 'ketik nama panjang');
      await d.click('Simpan', 'simpan tertunda');
      await d.emit('lepas simpan', () => release.nickname!());
      await d.click('Ubah nama panggilan', 'buka editor akun nama panggilan', 0);
      await d.click('Batal', 'batal edit');
      await d.click('Ubah nama panggilan', 'buka editor lagi', 0);
      await d.type(NICK_INPUT, '  Ibu Citra  ', 'ketik nama dengan spasi');
      await d.click('Simpan', 'simpan nama bersih');
      await d.emit('lepas simpan kedua', () => release.nickname!());
    },
  },
  {
    name: 'tanpa akun dan tanpa handler: nilai bawaan',
    element: (c) => <c.SettingsScreen />,
    play: async (d) => {
      await d.mount();
      await d.tab('Aksesibilitas & Privasi', 'tab privasi');
      await d.click('Unduh Salinan Rekam Medis (JSON)', 'unduh salinan tanpa akun');
      await d.click('HAPUS AKUN', 'buka konfirmasi hapus');
      await d.type(CONFIRM_INPUT, 'HAPUS AKUN', 'ketik konfirmasi');
      await d.click('Konfirmasi Hapus Permanen', 'hapus tanpa handler');
      await d.switchToggle('kontras tanpa handler');
    },
  },
  {
    name: 'akun pertama dipakai tanpa initialAccount dan pesan galat beralih',
    element: (c) => (
      <c.SettingsScreen
        accounts={[ACCOUNT_C, ACCOUNT_B]}
        switchError="Belum dapat beralih akun."
        onSwitchAccount={async (userId: string) => log('props.onSwitchAccount', userId)}
      />
    ),
    play: async (d) => {
      await d.mount();
      await d.click('Beralih', 'beralih tanpa handler lain', 0);
    },
  },
  {
    name: 'hash #telegram membuka tab notifikasi dengan kartu Telegram dan kartu preferensi',
    setup: () => {
      window.location.hash = '#telegram';
    },
    element: (c) => <c.SettingsScreen {...recordingProps()} />,
    play: async (d) => {
      await d.mount();
      await d.tab('Akun & Keluarga', 'tab akun');
      await d.tab('Notifikasi & Telegram', 'tab notifikasi lagi');
    },
  },
  {
    name: 'hash #profil-medis membuka tab profil medis lalu pindah ke tab lain',
    setup: () => {
      window.location.hash = '#profil-medis';
    },
    element: (c) => <c.SettingsScreen {...recordingProps()} />,
    play: async (d) => {
      await d.mount();
      await d.tab('Aksesibilitas & Privasi', 'tab privasi');
      await d.tab('Profil Medis', 'tab profil lagi');
      await d.tab('Notifikasi & Telegram', 'tab notifikasi');
      await d.tab('Akun & Keluarga', 'tab akun');
    },
  },
  {
    name: 'hash #aksesibilitas-privasi membuka tab privasi',
    setup: () => {
      window.location.hash = '#aksesibilitas-privasi';
    },
    element: (c) => <c.SettingsScreen {...recordingProps({ highContrast: true })} />,
    play: async (d) => {
      await d.mount();
      await d.switchToggle('kontras tinggi dimatikan');
    },
  },
  {
    name: 'hash #notifikasi membuka tab notifikasi',
    setup: () => {
      window.location.hash = '#notifikasi';
      state.telegramStatus = STATUS_LINKED;
    },
    element: (c) => <c.SettingsScreen {...recordingProps()} initialTab="profil" />,
    play: async (d) => {
      await d.mount();
    },
  },
  {
    name: 'hash tak dikenal tidak mengubah tab awal',
    setup: () => {
      window.location.hash = '#lainnya';
    },
    element: (c) => <c.SettingsScreen {...recordingProps()} initialTab="privasi" />,
    play: async (d) => {
      await d.mount();
    },
  },
  {
    name: 'tab privasi: unduh salinan berhasil lalu pesan hilang, dan unduh gagal',
    element: (c) => <c.SettingsScreen {...recordingProps()} initialTab="privasi" />,
    play: async (d) => {
      await d.mount();
      await d.click('Unduh Salinan Rekam Medis (JSON)', 'unduh salinan');
      await d.advance(2999, 'pesan belum hilang');
      await d.advance(1, 'pesan hilang');
      await d.emit('salinan akan gagal', () => {
        state.copyFailure = new Error('jaringan putus');
      });
      await d.click('Unduh Salinan Rekam Medis (JSON)', 'unduh gagal');
    },
  },
  {
    name: 'tab privasi: hapus akun dengan konfirmasi, tertunda, galat Error dan non-Error, lalu batal',
    setup: () => hold('delete', 'deleteGate'),
    element: (c) => <c.SettingsScreen {...recordingProps()} initialTab="privasi" />,
    play: async (d) => {
      await d.mount();
      await d.click('HAPUS AKUN', 'buka konfirmasi');
      await d.click('Konfirmasi Hapus Permanen', 'belum ketik konfirmasi (nonaktif)');
      await d.type(CONFIRM_INPUT, 'hapus akun', 'konfirmasi huruf kecil');
      await d.type(CONFIRM_INPUT, '  HAPUS AKUN  ', 'konfirmasi dengan spasi');
      await d.click('Konfirmasi Hapus Permanen', 'hapus tertunda');
      await d.click('Batal', 'batal saat menghapus (nonaktif)');
      await d.emit('lepas hapus', () => release.delete!());
      await d.emit('hapus akan gagal Error', () => {
        state.deleteGate = null;
        state.deleteFailure = new Error('Server menolak penghapusan.');
      });
      await d.click('Konfirmasi Hapus Permanen', 'hapus gagal Error');
      await d.emit('hapus akan gagal non-Error', () => {
        state.deleteFailure = 'ditolak';
      });
      await d.click('Konfirmasi Hapus Permanen', 'hapus gagal non-Error');
      await d.click('Batal', 'batal membersihkan konfirmasi dan galat');
      await d.click('HAPUS AKUN', 'buka konfirmasi lagi: isian kosong');
    },
  },
  {
    name: 'tab privasi: hapus akun berhasil memanggil handler akun',
    setup: () => hold('deleteHandler', 'deleteHandlerGate'),
    element: (c) => <c.SettingsScreen {...recordingProps()} initialTab="privasi" />,
    play: async (d) => {
      await d.mount();
      await d.click('HAPUS AKUN', 'buka konfirmasi');
      await d.type(CONFIRM_INPUT, 'HAPUS AKUN', 'ketik konfirmasi');
      await d.click('Konfirmasi Hapus Permanen', 'hapus berhasil, handler tertunda');
      await d.emit('lepas handler', () => release.deleteHandler!());
      await d.switchToggle('kontras tinggi dinyalakan');
    },
  },
  {
    name: 'kartu Telegram dari tab: muat status, hubungkan lewat widget, jeda, tes, dan putus',
    setup: () => {
      window.location.hash = '#telegram';
      hold('link', 'linkGate');
    },
    element: (c) => <c.SettingsScreen {...recordingProps()} />,
    play: async (d) => {
      await d.mount();
      await d.telegramAuth('callback widget memulai penautan');
      await d.emit('lepas penautan', () => release.link!());
      await d.click('Notifikasi Aktif', 'jeda notifikasi');
      await d.click('Kirim Tes Notifikasi', 'kirim tes');
      await d.click('Putuskan Telegram', 'putuskan');
    },
  },
  {
    name: 'kartu Telegram: skipInitialFetch dengan status terhubung, jeda dan galat',
    element: (c) => <c.TelegramReminderCard initialStatus={STATUS_LINKED} skipInitialFetch />,
    play: async (d) => {
      await d.mount();
      await d.click('Notifikasi Aktif', 'jeda notifikasi');
      await d.click('Notifikasi Dijeda', 'aktifkan lagi');
      await d.emit('jeda akan gagal Error', () => {
        state.toggleFailure = new Error('Preferensi ditolak.');
      });
      await d.click('Notifikasi Aktif', 'jeda gagal Error');
      await d.emit('jeda akan gagal non-Error', () => {
        state.toggleFailure = 'x';
      });
      await d.click('Notifikasi Aktif', 'jeda gagal non-Error');
    },
  },
  {
    name: 'kartu Telegram: kirim tes tertunda, berhasil, gagal Error dan non-Error',
    setup: () => hold('test', 'testGate'),
    element: (c) => <c.TelegramReminderCard initialStatus={STATUS_LINKED} skipInitialFetch />,
    play: async (d) => {
      await d.mount();
      await d.click('Kirim Tes Notifikasi', 'kirim tes tertunda');
      await d.emit('lepas tes', () => release.test!());
      await d.emit('tes akan gagal Error', () => {
        state.testGate = null;
        state.testFailure = new Error('Bot belum dimulai.');
      });
      await d.click('Kirim Tes Notifikasi', 'tes gagal Error');
      await d.emit('tes akan gagal non-Error', () => {
        state.testFailure = 0;
      });
      await d.click('Kirim Tes Notifikasi', 'tes gagal non-Error');
    },
  },
  {
    name: 'kartu Telegram: putus gagal Error dan non-Error lalu berhasil',
    element: (c) => <c.TelegramReminderCard initialStatus={STATUS_LINKED} skipInitialFetch />,
    play: async (d) => {
      await d.mount();
      await d.emit('putus akan gagal Error', () => {
        state.unlinkFailure = new Error('Gagal memutus.');
      });
      await d.click('Putuskan Telegram', 'putus gagal Error');
      await d.emit('putus akan gagal non-Error', () => {
        state.unlinkFailure = 'x';
      });
      await d.click('Putuskan Telegram', 'putus gagal non-Error');
      await d.emit('putus akan berhasil', () => {
        state.unlinkFailure = null;
      });
      await d.click('Putuskan Telegram', 'putus berhasil');
    },
  },
  {
    name: 'kartu Telegram: hubungkan berhasil tanpa pesan sambutan, gagal Error dan non-Error',
    element: (c) => <c.TelegramReminderCard />,
    setup: () => {
      state.linkResult = { ...STATUS_LINKED, welcome_sent: false, telegram_username: null, telegram_first_name: null, phone_number: null, timezone: '' };
    },
    play: async (d) => {
      await d.mount();
      await d.emit('hubungkan akan gagal Error', () => {
        state.linkFailure = new Error('Tanda tangan tidak valid.');
      });
      await d.telegramAuth('hubungkan gagal Error');
      await d.emit('hubungkan akan gagal non-Error', () => {
        state.linkFailure = 'x';
      });
      await d.telegramAuth('hubungkan gagal non-Error');
      await d.emit('hubungkan akan berhasil', () => {
        state.linkFailure = null;
      });
      await d.telegramAuth('hubungkan berhasil tanpa sambutan');
    },
  },
  {
    name: 'kartu Telegram: status gagal dimuat (Error)',
    setup: () => {
      state.telegramStatusFailure = new Error('Status Telegram gagal.');
    },
    element: (c) => <c.TelegramReminderCard />,
    play: async (d) => {
      await d.mount();
    },
  },
  {
    name: 'kartu Telegram: status gagal dimuat (non-Error)',
    setup: () => {
      state.telegramStatusFailure = 'x';
    },
    element: (c) => <c.TelegramReminderCard />,
    play: async (d) => {
      await d.mount();
    },
  },
  {
    name: 'kartu Telegram: bot belum dikonfigurasi, status tertunda lalu tampil',
    setup: () => {
      state.telegramStatus = { ...STATUS_UNLINKED, bot_configured: false, bot_identity_checked: false, bot_username: '' };
      hold('status', 'telegramStatusGate');
    },
    element: (c) => <c.TelegramReminderCard />,
    play: async (d) => {
      await d.mount();
      await d.emit('lepas status', () => release.status!());
    },
  },
  {
    name: 'kartu Telegram: token bot tidak cocok menonaktifkan login',
    setup: () => {
      state.telegramStatus = { ...STATUS_UNLINKED, bot_identity_valid: false, bot_username: 'BotLain' };
    },
    element: (c) => <c.TelegramReminderCard />,
    play: async (d) => {
      await d.mount();
    },
  },
  {
    name: 'kartu Telegram: SSR dengan status awal tanpa ambil ulang',
    element: (c) => <c.TelegramReminderCard initialStatus={{ ...STATUS_LINKED, telegram_username: null, telegram_first_name: null, phone_number: null, timezone: '' }} />,
    play: async (d) => {
      await d.mount();
    },
  },
  {
    name: 'kartu Telegram: prop skipInitialFetch berubah saat status tertunda (hasil basi diabaikan, efek berjalan ulang)',
    setup: () => {
      state.telegramStatus = STATUS_LINKED;
      hold('status', 'telegramStatusGate');
    },
    element: (c) => <SkipFetchToggle Card={c.TelegramReminderCard} />,
    play: async (d) => {
      await d.mount();
      await d.click('ganti-skip', 'lewati ambil status saat permintaan tertunda');
      await d.emit('lepas status basi', () => release.status!());
      await d.click('ganti-skip', 'ambil status lagi (gate sudah terbuka)');
    },
  },
  {
    name: 'kartu Telegram: prop skipInitialFetch berubah saat status gagal tertunda (galat basi diabaikan)',
    setup: () => {
      state.telegramStatusFailure = new Error('Status basi gagal.');
      hold('status', 'telegramStatusGate');
    },
    element: (c) => <SkipFetchToggle Card={c.TelegramReminderCard} />,
    play: async (d) => {
      await d.mount();
      await d.click('ganti-skip', 'lewati ambil status saat permintaan tertunda');
      await d.emit('lepas galat basi', () => release.status!());
    },
  },
  {
    name: 'kartu Telegram: unmount saat status tertunda membersihkan widget dan mengabaikan hasil',
    setup: () => hold('status', 'telegramStatusGate'),
    element: (c) => <c.TelegramReminderCard />,
    play: async (d) => {
      await d.mount();
    },
    afterUnmount: async () => {
      release.status!();
      await vi.advanceTimersByTimeAsync(10);
      log('post.widgetCallback', typeof (window as { onBantuSehatTelegramAuth?: unknown }).onBantuSehatTelegramAuth);
    },
  },
  {
    name: 'kartu Telegram: unmount membersihkan callback widget',
    element: (c) => <c.TelegramReminderCard />,
    play: async (d) => {
      await d.mount();
      log('pre.widgetCallback', typeof (window as { onBantuSehatTelegramAuth?: unknown }).onBantuSehatTelegramAuth);
    },
    afterUnmount: async () => {
      log('post.widgetCallback', typeof (window as { onBantuSehatTelegramAuth?: unknown }).onBantuSehatTelegramAuth);
    },
  },
  {
    name: 'unmount saat pesan salinan tampil: timer pesan tetap berjalan',
    element: (c) => <c.SettingsScreen {...recordingProps()} initialTab="privasi" />,
    play: async (d) => {
      await d.mount();
      await d.click('Unduh Salinan Rekam Medis (JSON)', 'unduh salinan');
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

export async function runScenario(components: Components, scenario: Scenario): Promise<ScenarioOutput> {
  calls.length = 0;
  release = {};
  state = freshState();
  telegramFake.reset();
  accountFake.reset();
  webPushFake.reset();
  profileFake.reset();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.location.hash = '';
  const restore = freezeEnvironment();
  let restoreGlobals: (() => void) | null = null;
  let rec: StepRecorder | null = null;
  try {
    // `setup` lebih dulu: fake dan global yang bergantung padanya dipasang sebelum layar dirender.
    scenario.setup?.();
    restoreGlobals = installGlobals();
    const ssr = renderToString(scenario.element(components));
    rec = renderWithSteps(scenario.element(components));
    await scenario.play(new Driver(rec));
    if (rec.steps.length > MAX_STEPS) throw new Error(`skenario "${scenario.name}" merekam ${rec.steps.length} langkah (maks ${MAX_STEPS})`);
    // Unmount adalah langkah akhir yang direkam: pembersihan masuk ke `calls`.
    const mounted = rec;
    log('harness.unmount');
    await act(async () => {
      mounted.unmount();
    });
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
