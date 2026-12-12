// Harness characterization layar SOS (Task 11): EmergencySosScreen, EmergencyContactsManager, dan SosCountdownModal.
// Mengunci SSR; lokasi GPS (berhasil, galat, tidak ada geolocation, sedang mencari); salin koordinat; panduan P3K;
// edit profil ICE; hitung mundur SOS 7 detik lalu kirim (dengan/ tanpa lokasi), batal, kirim sekarang, galat;
// kontak darurat (muat, tambah, validasi nomor otomatis 600 ms, edit, aktif/nonaktif, hapus, undangan, template);
// serta pembersihan saat unmount (timer hitung mundur dan timer validasi).
//
// Fake perekam: klien SOS (`@/data/sos/sos-client`) dan store ICE (`@/data/sos/ice-profile-store`). API browser
// (navigator.geolocation dengan callback tertunda, navigator.vibrate, navigator.clipboard, navigator.share,
// crypto.randomUUID) dipasang sebagai fake perekam SETELAH `setup()`. Tautan `tel:`, `sms:` dan `wa.me` hanya
// diklik dengan navigasi dicegah; yang direkam adalah atribut `href` di HTML.
import { act, fireEvent } from '@testing-library/react';
import type { ComponentType, ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { useState } from 'react';
import { vi } from 'vitest';
import type {
  EmergencyContactItem,
  EmergencyIceProfile,
  EmergencySosSettings,
  SosConfigResponse,
  SosTriggerResponse,
  SosValidatePhoneResponse,
} from '@/domain/entities/emergency-ice';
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
  config: SosConfigResponse;
  /** Jawaban `getSosConfig` per panggilan (didahulukan sebelum `config`); `gate` menunda jawabannya. */
  configQueue: Array<{ value: SosConfigResponse; gate?: Promise<void> }>;
  configFailure: unknown;
  configGate: Promise<void> | null;
  saveFailure: unknown;
  validateFailure: unknown;
  phoneResults: Record<string, SosValidatePhoneResponse>;
  triggerResult: SosTriggerResponse;
  triggerFailure: unknown;
  triggerGate: Promise<void> | null;
  ice: Record<string, EmergencyIceProfile>;
  geolocation: 'none' | 'manual';
  clipboard: 'ok' | 'fail' | 'none';
  share: 'none' | 'ok' | 'fail';
  uuidCounter: number;
}

export const SETTINGS: EmergencySosSettings = {
  message_template: 'Tolong saya, ini darurat.',
  include_location: true,
  auto_alert_on_crisis_chat: true,
  countdown_seconds: 7,
};
const CONTACT_LINKED: EmergencyContactItem = {
  id: 'c-linked',
  name: 'Siti Rahma',
  phone: '081234567890',
  relation: 'Istri',
  is_active: true,
  telegram_linked: true,
  telegram_username: 'siti_r',
  invite_token: null,
  invite_link: null,
};
const CONTACT_PENDING: EmergencyContactItem = {
  id: 'c-pending',
  name: 'Budi',
  phone: '081200000000',
  relation: null,
  is_active: false,
  telegram_linked: false,
  telegram_username: null,
  invite_token: 'tok-budi',
  invite_link: 'https://t.me/BantuSehatBot?start=tok-budi',
};
const CONTACT_LINKED_NO_NAME: EmergencyContactItem = { ...CONTACT_LINKED, id: 'c-nouser', name: 'Dewi', relation: 'Teman', telegram_username: null };

function baseConfig(contacts: EmergencyContactItem[], settings: Partial<EmergencySosSettings> = {}): SosConfigResponse {
  return {
    bot_configured: true,
    bot_username: 'BantuSehatBot',
    patient_name: 'Ani Wulandari',
    emergency_contacts: contacts,
    sos_settings: { ...SETTINGS, ...settings },
  };
}

const TRIGGER_OK: SosTriggerResponse = {
  ok: true,
  sent_count: 1,
  failed_count: 1,
  total_active: 2,
  sent_to: [{ id: 'c-linked', name: 'Siti Rahma', phone: '081234567890' }],
  failed_to: [{ id: 'c-pending', name: 'Budi', error: 'chat tidak ditemukan' }],
  location_included: true,
  dispatched_at: '2026-01-15T02:00:07.000Z',
};

function freshState(): ScenarioState {
  return {
    config: baseConfig([]),
    configQueue: [],
    configFailure: null,
    configGate: null,
    saveFailure: null,
    validateFailure: null,
    phoneResults: {},
    triggerResult: TRIGGER_OK,
    triggerFailure: null,
    triggerGate: null,
    ice: {},
    geolocation: 'manual',
    clipboard: 'ok',
    share: 'none',
    uuidCounter: 0,
  };
}

let state = freshState();

// Nilai bawaan ICE memuat `new Date()` saat modul domain dievaluasi, jadi dimuat malas (dalam jam beku, bukan saat
// harness diimpor) agar `updatedAtIso` ikut jam skenario.
let defaultIce: EmergencyIceProfile;

export const sosFake = createRecordingFake(
  'sos',
  {
    getSosConfig: async (): Promise<SosConfigResponse> => {
      const queued = state.configQueue.shift();
      if (queued) {
        if (queued.gate) await queued.gate;
        return JSON.parse(JSON.stringify(queued.value)) as SosConfigResponse;
      }
      if (state.configGate) await state.configGate;
      if (state.configFailure !== null) throw state.configFailure;
      return JSON.parse(JSON.stringify(state.config)) as SosConfigResponse;
    },
    saveSosConfig: async (payload: {
      emergency_contacts: Array<Pick<EmergencyContactItem, 'id' | 'name' | 'phone' | 'relation' | 'is_active' | 'invite_token'>>;
      sos_settings?: Partial<EmergencySosSettings>;
    }): Promise<SosConfigResponse> => {
      if (state.saveFailure !== null) throw state.saveFailure;
      return {
        ...state.config,
        emergency_contacts: payload.emergency_contacts.map((c) => ({
          ...c,
          telegram_linked: !c.invite_token,
          telegram_username: null,
          invite_link: c.invite_token ? `https://t.me/BantuSehatBot?start=${c.invite_token}` : null,
        })),
        sos_settings: { ...SETTINGS, ...payload.sos_settings },
      };
    },
    validateSosPhone: async (phone: string): Promise<SosValidatePhoneResponse> => {
      if (state.validateFailure !== null) throw state.validateFailure;
      return (
        state.phoneResults[phone] ?? {
          found: false,
          has_account: false,
          telegram_logged_in: false,
          telegram_username: null,
          full_name: null,
          invite_token: `tok-${phone}`,
          invite_link: `https://t.me/BantuSehatBot?start=tok-${phone}`,
          bot_username: 'BantuSehatBot',
        }
      );
    },
    triggerSosAlert: async (_payload: unknown): Promise<SosTriggerResponse> => {
      if (state.triggerGate) await state.triggerGate;
      if (state.triggerFailure !== null) throw state.triggerFailure;
      return state.triggerResult;
    },
  },
  calls,
);

export const iceFake = createRecordingFake(
  'ice',
  {
    readIceProfile: (userId?: string | null): EmergencyIceProfile => state.ice[userId ?? 'guest'] ?? defaultIce,
    saveIceProfile: (profile: EmergencyIceProfile, userId?: string | null): EmergencyIceProfile => {
      const updated = { ...profile, updatedAtIso: new Date().toISOString() };
      state.ice[userId ?? 'guest'] = updated;
      return updated;
    },
  },
  calls,
);

// ----- fake API browser (dipasang setelah `setup`) -----

interface PendingPosition {
  success: (pos: { coords: { latitude: number; longitude: number; accuracy: number } }) => void;
  error: (err: { code: number; message: string }) => void;
}

let pendingPositions: PendingPosition[] = [];

function defineNavigator(name: string, value: unknown): () => void {
  const own = Object.getOwnPropertyDescriptor(navigator, name);
  Object.defineProperty(navigator, name, { configurable: true, writable: true, value });
  return () => {
    if (own) Object.defineProperty(navigator, name, own);
    else delete (navigator as unknown as Record<string, unknown>)[name];
  };
}

function installGlobals(): () => void {
  const restores: Array<() => void> = [];
  pendingPositions = [];
  if (state.geolocation === 'manual') {
    restores.push(
      defineNavigator('geolocation', {
        getCurrentPosition: (success: PendingPosition['success'], error: PendingPosition['error'], options?: unknown) => {
          log('geolocation.getCurrentPosition', options);
          pendingPositions.push({ success, error });
        },
      }),
    );
  } else {
    restores.push(defineNavigator('geolocation', undefined));
  }
  restores.push(
    defineNavigator('vibrate', (pattern: unknown) => {
      log('navigator.vibrate', pattern);
      return true;
    }),
  );
  restores.push(
    defineNavigator(
      'clipboard',
      state.clipboard === 'none'
        ? undefined
        : {
            writeText: async (value: string) => {
              log('clipboard.writeText', value);
              if (state.clipboard === 'fail') throw new Error('clipboard ditolak');
            },
          },
    ),
  );
  restores.push(
    defineNavigator(
      'share',
      state.share === 'none'
        ? undefined
        : async (data: unknown) => {
            log('navigator.share', data);
            if (state.share === 'fail') throw new Error('share dibatalkan');
          },
    ),
  );
  const uuid = vi.spyOn(crypto, 'randomUUID').mockImplementation((() => {
    state.uuidCounter += 1;
    return `uuid-${state.uuidCounter}`;
  }) as typeof crypto.randomUUID);
  return () => {
    uuid.mockRestore();
    for (const restore of restores.reverse()) restore();
  };
}

// ----- komponen dan props -----

/** Pembungkus yang membuka dan menutup modal lewat tombol, agar efek `open` berjalan ulang pada instance yang sama. */
export function ModalToggle({ Modal }: { Modal: ComponentType<Record<string, unknown>> }): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button type="button" onClick={() => setOpen((prev) => !prev)}>
        ganti-modal
      </button>
      <Modal open={open} onClose={() => log('props.onClose')} />
    </div>
  );
}

/** Pembungkus yang mengganti `initialSeconds` lewat tombol, agar efek konfigurasi berjalan ulang saat modal tetap terbuka. */
export function SecondsToggle({ Modal }: { Modal: ComponentType<Record<string, unknown>> }): ReactElement {
  const [seconds, setSeconds] = useState(7);
  return (
    <div>
      <button type="button" onClick={() => setSeconds((prev) => (prev === 7 ? 8 : 7))}>
        ganti-detik
      </button>
      <Modal open initialSeconds={seconds} onClose={() => log('props.onClose')} />
    </div>
  );
}

export interface Components {
  Screen: ComponentType<Record<string, unknown>>;
  Manager: ComponentType<Record<string, unknown>>;
  Modal: ComponentType<Record<string, unknown>>;
}

// ----- driver -----

class Driver extends ScreenDriver {
  async mount(): Promise<void> {
    await this.advance(0, 'mount selesai');
  }

  async type(selector: string, value: string, label?: string): Promise<void> {
    await this.select(selector, value, label);
  }

  async submit(label?: string): Promise<void> {
    const form = this.root.querySelector('form');
    if (!form) throw new Error('form tidak ada');
    await this.act(() => fireEvent.submit(form), label);
  }

  /** Berhasilkan semua permintaan lokasi yang tertunda. */
  async geoSucceed(label?: string, latitude = -6.2, longitude = 106.816666, accuracy = 12.4): Promise<void> {
    const queue = pendingPositions;
    pendingPositions = [];
    await this.act(() => queue.forEach((p) => p.success({ coords: { latitude, longitude, accuracy } })), label);
  }

  /** Gagalkan semua permintaan lokasi yang tertunda. */
  async geoFail(label?: string): Promise<void> {
    const queue = pendingPositions;
    pendingPositions = [];
    await this.act(() => queue.forEach((p) => p.error({ code: 1, message: 'ditolak' })), label);
  }

  /** Maju satu detik tanpa merekam langkah. */
  async tick(seconds: number): Promise<void> {
    for (let i = 0; i < seconds; i += 1) await this.act(() => vi.advanceTimersByTimeAsync(1000));
  }

  /** Klik tautan menurut awalan href; navigasi (tel:, sms:, wa.me) dicegah agar tidak memengaruhi skenario lain. */
  async clickHref(prefix: string, label?: string): Promise<void> {
    const found = this.root.querySelector(`a[href^="${prefix}"]`);
    if (!found) throw new Error(`tautan href "${prefix}" tidak ditemukan`);
    const block = (event: Event) => event.preventDefault();
    found.addEventListener('click', block);
    await this.act(() => fireEvent.click(found), label);
    found.removeEventListener('click', block);
  }

  async checkbox(index: number, label?: string): Promise<void> {
    const boxes = [...this.root.querySelectorAll('input[type="checkbox"]')];
    const box = boxes[index];
    if (!box) throw new Error(`checkbox #${index} tidak ada`);
    await this.act(() => fireEvent.click(box), label);
  }
}

let release: Record<string, () => void> = {};

function hold(name: string, key: keyof ScenarioState): void {
  (state as unknown as Record<string, unknown>)[key] = new Promise<void>((resolve) => {
    release[name] = resolve;
  });
}

const NAME = 'input[placeholder="Nama (mis. Ibu, Budi)"]';
const PHONE = 'input[type="tel"]';
const RELATION = 'input[placeholder="Hubungan (Orang Tua, Teman)"]';
const START = 'Otomatis di Background';

function seedVault(): void {
  window.localStorage.setItem(
    'healty_multi_account_vault_v1',
    JSON.stringify({
      activeUserId: 'user-a',
      accounts: [
        { userId: 'user-a', email: 'ani@keluarga.id', displayName: 'Ani', provider: 'email', lastActiveAt: '2026-01-14T03:00:00.000Z' },
      ],
    }),
  );
}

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
    name: 'layar: lokasi berhasil, salin koordinat, panduan P3K, tautan darurat, dan profil ICE',
    setup: () => {
      seedVault();
      state.ice['user-a'] = { ...defaultIce, fullName: 'Ani Wulandari', emergencyContactName: 'Siti', emergencyContactPhone: '081234567890' };
      state.config = baseConfig([CONTACT_LINKED]);
    },
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
      await d.geoSucceed('lokasi didapat');
      await d.clickStarting('⧉', 'salin koordinat');
      await d.advance(2000, 'label salin kembali');
      await d.clickHref('tel:119', 'klik panggil 119 (navigasi dicegah)');
      await d.clickHref('tel:0812', 'klik panggil ICE');
      await d.clickHref('https://wa.me/', 'klik WhatsApp');
      await d.clickHref('sms:', 'klik SMS');
      await d.clickStarting('Bantuan Hidup Dasar', 'tutup panduan CPR');
      await d.clickStarting('Tersedak Saluran Napas', 'buka panduan tersedak');
      await d.clickStarting('Tersedak Saluran Napas', 'tutup panduan tersedak');
      await d.clickStarting('Perdarahan Masif', 'buka panduan perdarahan');
    },
  },
  {
    name: 'layar: lokasi ditolak lalu salin gagal diabaikan, tanpa vault memakai tamu',
    setup: () => {
      state.clipboard = 'fail';
    },
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
      await d.geoFail('lokasi ditolak');
    },
  },
  {
    name: 'layar: salin koordinat gagal dan clipboard tidak ada',
    setup: () => {
      state.clipboard = 'fail';
    },
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
      await d.geoSucceed('lokasi didapat');
      await d.clickStarting('⧉', 'salin gagal');
      await d.emit('clipboard dihapus', () => {
        (navigator as unknown as Record<string, unknown>).clipboard = undefined;
      });
      await d.clickStarting('⧉', 'salin tanpa clipboard');
    },
  },
  {
    name: 'layar: geolocation tidak tersedia',
    setup: () => {
      state.geolocation = 'none';
    },
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
    },
  },
  {
    name: 'layar: sedang mencari lokasi lalu unmount sebelum lokasi didapat',
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
    },
    afterUnmount: async () => {
      pendingPositions.forEach((p) => p.success({ coords: { latitude: 1, longitude: 2, accuracy: 3 } }));
      await vi.advanceTimersByTimeAsync(10);
    },
  },
  {
    name: 'layar: unmount sebelum timer muat awal dan pencarian lokasi',
    setup: seedVault,
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.emit('belum ada waktu berjalan', () => undefined);
    },
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(10);
    },
  },
  {
    name: 'layar: edit profil ICE (buka, ubah semua kolom, simpan, batal, tutup)',
    setup: seedVault,
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
      await d.click('Ubah Data ICE', 'buka edit ICE');
      await d.click('Batal', 'batal edit');
      await d.click('Ubah Data ICE', 'buka edit lagi');
      await d.click('✕', 'tutup dengan silang');
      await d.click('Ubah Data ICE', 'buka edit ketiga');
      await d.type('input[type="text"][required]', 'Ani W.', 'ubah nama');
      await d.type('select', 'O (Rhesus +)', 'ubah golongan darah');
      await d.type('input[placeholder^="Misal: Penisilin"]', 'Seafood', 'ubah alergi');
      await d.type('input[placeholder^="Misal: Asma"]', 'Asma', 'ubah penyakit kronis');
      await d.type('input[placeholder="Istri / Suami / Ayah"]', 'Suami', 'ubah hubungan');
      await d.type('input[placeholder="Nama kontak"]', 'Joko', 'ubah nama kontak');
      await d.type('input[type="tel"][placeholder^="08"]', '08111', 'ubah telepon ICE');
      await d.type('textarea[placeholder^="Instruksi khusus"]', 'Bawa inhaler', 'ubah catatan');
      await d.submit('simpan profil ICE');
    },
  },
  {
    name: 'layar: hitung mundur SOS 7 detik lalu kirim dengan lokasi',
    setup: () => {
      state.config = baseConfig([CONTACT_LINKED, CONTACT_PENDING]);
      hold('trigger', 'triggerGate');
    },
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
      await d.geoSucceed('lokasi layar didapat');
      await d.clickStarting(START, 'mulai SOS');
      await d.tick(3);
      await d.advance(0, 'tiga detik berlalu');
      await d.tick(3);
      await d.advance(0, 'enam detik berlalu');
      await d.tick(1);
      await d.advance(0, 'tujuh detik: mengambil lokasi');
      await d.geoSucceed('lokasi modal didapat');
      await d.emit('lepas kirim', () => release.trigger!());
      await d.click('Tutup', 'tutup modal hasil');
      await d.clickStarting(START, 'mulai SOS lagi (reset)');
    },
  },
  {
    name: 'layar: SOS dibatalkan di tengah hitung mundur tidak mengirim apa pun',
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
      await d.clickStarting(START, 'mulai SOS');
      await d.tick(3);
      await d.click('Batalkan', 'batalkan SOS');
      await d.advance(10_000, 'sepuluh detik kemudian tidak ada kiriman');
    },
  },
  {
    name: 'layar: SOS kirim sekarang lalu galat Error dan tutup',
    setup: () => {
      state.triggerFailure = new Error('Tidak ada kontak aktif.');
    },
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
      await d.clickStarting(START, 'mulai SOS');
      await d.click('Kirim Sekarang', 'kirim sekarang (ambil lokasi)');
      await d.geoSucceed('lokasi didapat, kirim gagal');
      await d.click('Tutup', 'tutup galat');
    },
  },
  {
    name: 'layar: unmount saat hitung mundur SOS berjalan membersihkan timer',
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
      await d.clickStarting(START, 'mulai SOS');
      await d.tick(2);
      await d.advance(0, 'dua detik berlalu');
    },
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    },
  },
  {
    name: 'modal: ketepatan satu detik, konfigurasi basi diabaikan setelah ditutup lalu dibuka kembali',
    setup: () => {
      state.configQueue = [
        { value: baseConfig([], { countdown_seconds: 9 }), gate: new Promise<void>((resolve) => { release.stale = resolve; }) },
        { value: baseConfig([], { countdown_seconds: 6 }) },
      ];
    },
    element: (c) => <ModalToggle Modal={c.Modal} />,
    play: async (d) => {
      await d.mount();
      await d.advance(999, '999 ms: belum berubah');
      await d.advance(1, '1000 ms: berkurang satu');
      await d.click('ganti-modal', 'tutup modal');
      await d.click('ganti-modal', 'buka kembali: konfigurasi kedua langsung 6');
      await d.emit('lepas konfigurasi basi (9)', () => release.stale!());
      await d.advance(999, 'konfigurasi basi tidak mengubah hitungan');
      await d.advance(1, 'satu detik kemudian');
    },
  },
  {
    name: 'modal: initialSeconds berubah setelah terkirim mengatur ulang penjaga dan mengirim lagi',
    setup: () => {
      state.config = baseConfig([], { include_location: false });
    },
    element: (c) => <SecondsToggle Modal={c.Modal} />,
    play: async (d) => {
      await d.mount();
      await d.click('Kirim Sekarang', 'kirim sekarang');
      await d.advance(0, 'hasil tampil');
      await d.click('ganti-detik', 'ganti initialSeconds: hitung mundur mulai lagi');
      await d.tick(9);
      await d.advance(0, 'hitung mundur habis: kirim kedua');
    },
  },
  {
    name: 'modal: klik Kirim Sekarang dua kali dalam satu tindakan hanya mengirim sekali',
    setup: () => {
      state.config = baseConfig([], { include_location: false });
    },
    element: (c) => <c.Modal open onClose={() => log('props.onClose')} />,
    play: async (d) => {
      await d.mount();
      await d.act(() => {
        const button = [...d.root.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim() === 'Kirim Sekarang')!;
        fireEvent.click(button);
        fireEvent.click(button);
      }, 'dua klik beruntun');
    },
  },
  {
    name: 'modal: konfigurasi countdown dibatasi 5 sampai 10 detik, tanpa lokasi',
    setup: () => {
      state.config = baseConfig([CONTACT_LINKED], { countdown_seconds: 3, include_location: false });
    },
    element: (c) => <c.Modal open onClose={() => log('props.onClose')} />,
    play: async (d) => {
      await d.mount();
      await d.tick(4);
      await d.advance(0, 'empat detik berlalu');
      await d.tick(1);
      await d.advance(0, 'kirim tanpa lokasi');
    },
  },
  {
    name: 'modal: countdown konfigurasi 15 dibatasi 10 dan sumber chat krisis dengan pesan khusus',
    setup: () => {
      state.config = baseConfig([CONTACT_LINKED], { countdown_seconds: 15 });
    },
    element: (c) => <c.Modal open triggerSource="crisis_chat" customMessage="Pasien menyebut ingin menyakiti diri" onClose={() => log('props.onClose')} />,
    play: async (d) => {
      await d.mount();
      await d.tick(9);
      await d.advance(0, 'sembilan detik berlalu');
      await d.tick(1);
      await d.advance(0, 'detik ke sepuluh: ambil lokasi');
      await d.geoFail('lokasi gagal dilanjutkan tanpa koordinat');
      await d.click('Tutup', 'tutup');
    },
  },
  {
    name: 'modal: konfigurasi gagal memakai bawaan initialSeconds dibatasi',
    setup: () => {
      state.configFailure = new Error('konfigurasi gagal');
      state.geolocation = 'none';
    },
    element: (c) => <c.Modal open initialSeconds={20} onClose={() => log('props.onClose')} />,
    play: async (d) => {
      await d.mount();
      await d.tick(9);
      await d.advance(0, 'sembilan detik berlalu');
      await d.tick(1);
      await d.advance(0, 'sepuluh detik: kirim tanpa geolocation');
    },
  },
  {
    name: 'modal: galat non-Error saat kirim memakai pesan bawaan',
    setup: () => {
      state.triggerFailure = 'x';
      state.config = baseConfig([], { include_location: false, countdown_seconds: 0 });
    },
    element: (c) => <c.Modal open initialSeconds={1} onClose={() => log('props.onClose')} />,
    play: async (d) => {
      await d.mount();
      await d.tick(5);
      await d.advance(0, 'hitung mundur selesai (nilai minimal lima detik)');
      await d.click('Tutup', 'tutup');
    },
  },
  {
    name: 'modal: ditutup lalu dibuka kembali mengulang hitung mundur dan konfigurasi tertunda diabaikan',
    setup: () => hold('config', 'configGate'),
    element: (c) => <c.Modal open={false} onClose={() => log('props.onClose')} />,
    play: async (d) => {
      await d.mount();
    },
    afterUnmount: async () => {
      release.config!();
      await vi.advanceTimersByTimeAsync(10);
    },
  },
  {
    name: 'modal: unmount saat konfigurasi tertunda lalu dilepas',
    setup: () => hold('config', 'configGate'),
    element: (c) => <c.Modal open onClose={() => log('props.onClose')} />,
    play: async (d) => {
      await d.mount();
      await d.tick(2);
      await d.advance(0, 'dua detik berlalu saat konfigurasi tertunda');
    },
    afterUnmount: async () => {
      release.config!();
      await vi.advanceTimersByTimeAsync(10_000);
    },
  },
  {
    name: 'modal: unmount saat mengambil lokasi dan menunggu server',
    setup: () => {
      state.config = baseConfig([CONTACT_LINKED]);
      hold('trigger', 'triggerGate');
    },
    element: (c) => <c.Modal open onClose={() => log('props.onClose')} />,
    play: async (d) => {
      await d.mount();
      await d.click('Kirim Sekarang', 'kirim sekarang (menunggu lokasi)');
      await d.geoSucceed('lokasi didapat, server tertunda');
    },
    afterUnmount: async () => {
      release.trigger!();
      await vi.advanceTimersByTimeAsync(10);
    },
  },
  {
    name: 'kontak: muat, daftar, refresh, galat Error dan non-Error',
    setup: () => {
      state.config = baseConfig([CONTACT_LINKED, CONTACT_PENDING, CONTACT_LINKED_NO_NAME]);
      state.configGate = null;
    },
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.emit('muat akan gagal Error', () => {
        state.configFailure = new Error('Server SOS mati.');
      });
      await d.click('Refresh Status', 'refresh gagal Error');
      await d.emit('muat akan gagal non-Error', () => {
        state.configFailure = 'x';
      });
      await d.click('Refresh Status', 'refresh gagal non-Error');
      await d.emit('muat akan berhasil', () => {
        state.configFailure = null;
        state.config = { ...baseConfig([]), sos_settings: undefined as unknown as EmergencySosSettings, emergency_contacts: undefined as unknown as EmergencyContactItem[] };
      });
      await d.click('Refresh Status', 'refresh tanpa kontak dan pengaturan bawaan');
    },
  },
  {
    name: 'kontak: tertunda memuat lalu tampil, pengaturan parsial memakai bawaan',
    setup: () => {
      state.config = {
        ...baseConfig([]),
        sos_settings: { message_template: '', include_location: false, countdown_seconds: 0 } as EmergencySosSettings,
      };
      hold('config', 'configGate');
    },
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.emit('masih memuat', () => undefined);
      await d.emit('lepas konfigurasi', () => release.config!());
    },
  },
  {
    name: 'kontak: validasi nomor otomatis 600 ms (terdaftar, belum login, belum terdaftar) dan salin undangan',
    setup: () => {
      state.config = baseConfig([]);
      state.phoneResults = {
        '0811111111': { found: true, has_account: true, telegram_logged_in: true, telegram_username: 'rina', full_name: 'Rina', invite_token: 't1', invite_link: null, bot_username: 'BantuSehatBot' },
        '0822222222': { found: false, has_account: true, telegram_logged_in: false, telegram_username: null, full_name: 'Tono', invite_token: 't2', invite_link: 'https://t.me/BantuSehatBot?start=t2', bot_username: 'BantuSehatBot' },
      };
    },
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.type(PHONE, '0811', 'nomor terlalu pendek');
      await d.advance(1000, 'tidak ada validasi untuk nomor pendek');
      await d.type(PHONE, '0811111', 'nomor tujuh digit (batas bawah)');
      await d.advance(1000, 'tujuh digit tetap tidak divalidasi');
      await d.type(PHONE, '0811111111', 'nomor terdaftar diketik');
      await d.advance(599, 'belum 600 ms');
      await d.advance(1, 'validasi selesai: terdaftar');
      await d.type(PHONE, '0822222222', 'nomor belum login diketik');
      await d.advance(600, 'validasi: ada akun belum login');
      await d.click('Salin Link', 'salin link undangan pratinjau');
      await d.advance(2500, 'label tersalin kembali');
      await d.type(PHONE, '0833333333', 'nomor baru diketik');
      await d.advance(600, 'validasi: belum terdaftar');
      await d.type(PHONE, '08', 'nomor dihapus menjadi pendek');
    },
  },
  {
    name: 'kontak: tambah kontak dengan validasi, validasi gagal, dan penyimpanan gagal',
    setup: () => {
      state.config = baseConfig([CONTACT_LINKED]);
      state.phoneResults = {
        '0811111111': { found: true, has_account: true, telegram_logged_in: true, telegram_username: 'rina', full_name: 'Rina', invite_token: 't1', invite_link: null, bot_username: 'BantuSehatBot' },
      };
    },
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.click('+ Tambah Kontak Darurat', 'tambah kosong ditolak');
      await d.type(NAME, 'Rina', 'isi nama');
      await d.type(PHONE, '0811', 'isi nomor pendek');
      await d.click('+ Tambah Kontak Darurat', 'tambah nomor pendek ditolak');
      await d.type(PHONE, '0811111', 'isi nomor tujuh digit');
      await d.click('+ Tambah Kontak Darurat', 'tambah tujuh digit ditolak');
      await d.type(PHONE, '0811111111', 'isi nomor lengkap');
      await d.type(RELATION, '  Kakak  ', 'isi hubungan');
      await d.click('+ Tambah Kontak Darurat', 'tambah sebelum validasi otomatis selesai');
      await d.emit('siapkan simpan gagal Error', () => {
        state.saveFailure = new Error('Gagal menyimpan dari server.');
      });
      await d.type(NAME, 'Tono', 'isi nama kedua');
      await d.type(PHONE, '0899999999', 'nomor belum terdaftar');
      await d.advance(600, 'validasi otomatis: belum terdaftar');
      await d.click('+ Tambah Kontak Darurat', 'simpan gagal Error');
      await d.emit('siapkan simpan gagal non-Error', () => {
        state.saveFailure = 'x';
      });
      await d.type(NAME, 'Tono', 'isi ulang nama (formulir direset setelah gagal)');
      await d.type(PHONE, '0899999998', 'isi ulang nomor');
      await d.advance(600, 'validasi otomatis nomor baru');
      await d.click('+ Tambah Kontak Darurat', 'simpan gagal non-Error');
    },
  },
  {
    name: 'kontak: validasi gagal otomatis dan saat tambah (Error dan non-Error)',
    setup: () => {
      state.config = baseConfig([]);
      state.validateFailure = new Error('Validasi mati.');
    },
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.type(NAME, 'Rina', 'isi nama');
      await d.type(PHONE, '0811111111', 'isi nomor');
      await d.advance(600, 'validasi otomatis gagal Error');
      await d.emit('validasi gagal non-Error', () => {
        state.validateFailure = 'x';
      });
      await d.type(PHONE, '0811111112', 'ganti nomor');
      await d.advance(600, 'validasi otomatis gagal non-Error');
      await d.type(PHONE, '0811111113', 'ganti nomor lagi');
      await d.click('+ Tambah Kontak Darurat', 'tambah sebelum validasi: gagal non-Error');
      await d.emit('validasi gagal Error saat tambah', () => {
        state.validateFailure = new Error('Validasi saat tambah gagal.');
      });
      await d.type(PHONE, '0811111114', 'ganti nomor ketiga');
      await d.click('+ Tambah Kontak Darurat', 'tambah sebelum validasi: gagal Error');
    },
  },
  {
    name: 'layar: edit profil ICE tersimpan membuka formulir berisi data tersimpan',
    setup: () => {
      seedVault();
      state.ice['user-a'] = { ...defaultIce, fullName: 'Ani Wulandari', bloodType: 'O (Rhesus +)', allergies: 'Penisilin', emergencyContactName: 'Siti', emergencyContactPhone: '081234567890' };
    },
    element: (c) => <c.Screen />,
    play: async (d) => {
      await d.mount();
      await d.click('Ubah Data ICE', 'buka edit: formulir berisi data tersimpan');
      await d.click('Simpan Profil ICE', 'simpan tanpa ubahan');
    },
  },
  {
    name: 'kontak: salin dua tautan undangan berurutan, pengatur waktu pertama tidak menghapus label kedua',
    setup: () => {
      state.config = baseConfig([CONTACT_PENDING, { ...CONTACT_PENDING, id: 'c-pending-2', name: 'Sari', invite_link: 'https://t.me/BantuSehatBot?start=tok-sari' }]);
    },
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.click('Salin Link', 'salin tautan pertama', 0);
      await d.advance(1000, 'satu detik berlalu');
      await d.click('Salin Link', 'salin tautan kedua', 0);
      await d.advance(1500, 'pengatur waktu pertama habis: label kedua tetap');
      await d.advance(1000, 'pengatur waktu kedua habis');
    },
  },
  {
    name: 'kontak: nomor tepat delapan digit divalidasi dan bisa ditambahkan',
    setup: () => {
      state.config = baseConfig([]);
    },
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.type(NAME, 'Lina', 'isi nama');
      await d.type(PHONE, '08111111', 'isi nomor delapan digit');
      await d.advance(600, 'validasi delapan digit selesai');
      await d.click('+ Tambah Kontak Darurat', 'tambah kontak delapan digit');
    },
  },
  {
    name: 'kontak: mulai edit menghapus hasil validasi nomor sebelumnya',
    setup: () => {
      state.config = baseConfig([CONTACT_PENDING]);
    },
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.type(PHONE, '0899999999', 'ketik nomor');
      await d.advance(600, 'validasi selesai: hasil tampil');
      await d.click('Edit', 'mulai edit: hasil validasi lama hilang');
      await d.advance(600, 'validasi nomor kontak yang diedit');
    },
  },
  {
    name: 'kontak: countdown_seconds nol dari server dipertahankan saat disimpan',
    setup: () => {
      state.config = baseConfig([], { countdown_seconds: 0 });
    },
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.click('Simpan Template & Pengaturan SOS', 'simpan dengan countdown nol');
    },
  },
  {
    name: 'kontak: edit, perbarui, batal edit, aktif/nonaktif, dan hapus',
    setup: () => {
      state.config = baseConfig([CONTACT_LINKED, CONTACT_PENDING]);
    },
    element: (c) => <c.Manager onSaved={(contacts: unknown, settings: unknown) => log('props.onSaved', contacts, settings)} />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.click('Edit', 'edit kontak pertama', 0);
      await d.click('Batal Edit', 'batal edit');
      await d.click('Edit', 'edit kontak kedua', 1);
      await d.type(NAME, 'Budi Utomo', 'ubah nama');
      await d.click('Simpan Perubahan Kontak', 'simpan perubahan');
      await d.checkbox(0, 'nonaktifkan kontak pertama');
      await d.click('Hapus', 'hapus kontak pertama', 0);
    },
  },
  {
    name: 'kontak: undangan disalin, dibagikan, dan fallback',
    setup: () => {
      state.config = baseConfig([CONTACT_PENDING]);
      state.share = 'ok';
    },
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.click('Salin Link', 'salin undangan kontak');
      await d.advance(2500, 'label tersalin kembali');
      await d.click('Bagikan', 'bagikan dengan share');
      await d.emit('share akan gagal', () => {
        state.share = 'fail';
      });
      await d.emit('pasang ulang share gagal', () => {
        (navigator as unknown as Record<string, unknown>).share = async (data: unknown) => {
          log('navigator.share', data);
          throw new Error('share dibatalkan');
        };
      });
      await d.click('Bagikan', 'bagikan gagal jatuh ke salin');
      await d.emit('hapus share', () => {
        (navigator as unknown as Record<string, unknown>).share = undefined;
      });
      await d.click('Bagikan', 'bagikan tanpa share jatuh ke salin');
      await d.emit('clipboard akan gagal', () => {
        (navigator as unknown as Record<string, unknown>).clipboard = {
          writeText: async (value: string) => {
            log('clipboard.writeText', value);
            throw new Error('clipboard ditolak');
          },
        };
      });
      await d.click('Salin Link', 'salin gagal');
    },
  },
  {
    name: 'kontak: template pesan dan pengaturan (teks, lokasi, countdown) disimpan; mode compact menyembunyikan',
    setup: () => {
      state.config = baseConfig([CONTACT_LINKED]);
    },
    element: (c) => <c.Manager onSaved={(contacts: unknown, settings: unknown) => log('props.onSaved', contacts, settings)} />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.type('textarea', 'Tolong segera ke lokasi saya', 'ubah template');
      await d.checkbox(1, 'matikan lokasi');
      await d.type('select', '9', 'ubah countdown');
      await d.click('Simpan Template & Pengaturan SOS', 'simpan pengaturan');
    },
  },
  {
    name: 'kontak: mode compact tanpa template dan unmount saat debounce validasi',
    setup: () => {
      state.config = baseConfig([]);
    },
    element: (c) => <c.Manager compact />,
    play: async (d) => {
      await d.advance(0, 'muat selesai');
      await d.type(PHONE, '0811111111', 'ketik nomor');
    },
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(2000);
    },
  },
  {
    name: 'kontak: unmount saat memuat konfigurasi lalu dilepas',
    setup: () => hold('config', 'configGate'),
    element: (c) => <c.Manager />,
    play: async (d) => {
      await d.emit('masih memuat', () => undefined);
    },
    afterUnmount: async () => {
      release.config!();
      await vi.advanceTimersByTimeAsync(10);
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
  sosFake.reset();
  iceFake.reset();
  window.localStorage.clear();
  window.sessionStorage.clear();
  const restore = freezeEnvironment();
  defaultIce = (await import('@/domain/entities/emergency-ice')).DEFAULT_ICE_PROFILE;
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
