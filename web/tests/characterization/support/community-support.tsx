// Dukungan bersama harness komunitas (Task 10): fake perekam untuk `@/composition/community` dan `@/composition/soap`,
// tabel rute `communityRequest`, fake browser (confirm, prompt, scrollIntoView, randomUUID, visibilityState) yang
// dipasang SETELAH `setup()`, driver DOM, dan penjalan skenario (SSR, langkah, unmount sebagai langkah akhir terekam).
import { act, fireEvent } from '@testing-library/react';
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { IMPORT_TIMEOUT_MS, SCENARIO_TIMEOUT_MS, freezeEnvironment } from './deterministic-env';
import { renderWithSteps, type StepRecorder } from './dom-steps';
import { createGoldenStore, toPlain } from './golden';
import { createRecordingFake, type RecordedCall } from './recording-fake';
import { ScreenDriver } from './screen-driver';

export const calls: RecordedCall[] = [];

export function log(fn: string, ...args: unknown[]): void {
  calls.push({ fn, args: args.map((a) => (a === undefined ? null : JSON.parse(JSON.stringify(a)))) });
}

// ----- keadaan skenario -----

type AnyFn = (...args: any[]) => unknown;
export type RouteValue = unknown | ((init: RequestInit | undefined) => unknown);

export interface CommunityState {
  /** "METHOD /path" -> nilai, Error (ditolak), atau fungsi (init) -> nilai. Rute tidak ada = ditolak keras. */
  routes: Record<string, RouteValue>;
  /** Implementasi pengganti per fungsi composition (nama fungsi -> implementasi). */
  fns: Record<string, AnyFn>;
  /** Jawaban `window.confirm` berurutan (kosong = true). */
  confirms: boolean[];
  /** Jawaban `window.prompt` berurutan (null = batal). */
  prompts: Array<string | null>;
  visibility: 'visible' | 'hidden';
  soapHistory: unknown[];
  sessionSoaps: unknown[];
}

function freshState(): CommunityState {
  return { routes: {}, fns: {}, confirms: [], prompts: [], visibility: 'visible', soapHistory: [], sessionSoaps: [] };
}

export let state = freshState();
let uuidCounter = 0;

export function resetCommunityState(): void {
  state = freshState();
  uuidCounter = 0;
  calls.length = 0;
  communityFake.reset();
  soapFake.reset();
  routerFake.reset();
}

/** Promise yang diselesaikan dari luar, untuk menahan respons di tengah alur. */
export function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: unknown) => void } {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

// ----- fake composition komunitas -----

function resolveRoute(path: string, init?: RequestInit): unknown {
  const key = `${init?.method ?? 'GET'} ${path}`;
  if (init?.body instanceof FormData) {
    log('communityRequest.formData', [...init.body.entries()].map(([k, v]) => [k, v instanceof File ? `file:${v.name}:${v.size}` : v]));
  }
  if (!(key in state.routes)) return Promise.reject(new Error(`rute tidak diatur: ${key}`));
  const value = state.routes[key];
  const resolved = typeof value === 'function' ? (value as (i: RequestInit | undefined) => unknown)(init) : value;
  return resolved instanceof Error ? Promise.reject(resolved) : Promise.resolve(resolved);
}

function viaState(name: string, fallback: AnyFn): AnyFn {
  return (...args) => (state.fns[name] ?? fallback)(...args);
}

const empty = () => Promise.resolve([]);

export const communityFake = createRecordingFake(
  'community',
  {
    communityRequest: viaState('communityRequest', (path: string, init?: RequestInit) => resolveRoute(path, init)),
    listCommunityPosts: viaState('listCommunityPosts', empty),
    listFollowedCommunityPosts: viaState('listFollowedCommunityPosts', empty),
    listLikedCommunityPosts: viaState('listLikedCommunityPosts', empty),
    listSavedCommunityPosts: viaState('listSavedCommunityPosts', empty),
    toggleCommunityPostLike: viaState('toggleCommunityPostLike', () => Promise.resolve({})),
    toggleCommunityPostSave: viaState('toggleCommunityPostSave', () => Promise.resolve({})),
    uploadPostPhotos: viaState('uploadPostPhotos', () => Promise.resolve(undefined)),
    uploadPostVideo: viaState('uploadPostVideo', () => Promise.resolve(undefined)),
    getCommunityAppointment: viaState('getCommunityAppointment', () => Promise.reject(new Error('janji tidak diatur'))),
    getCommunityMember: viaState('getCommunityMember', () => Promise.reject(new Error('anggota tidak diatur'))),
    listPostComments: viaState('listPostComments', empty),
    createPostComment: viaState('createPostComment', () => Promise.resolve({})),
    removeComment: viaState('removeComment', () => Promise.resolve({})),
    reportPostComment: viaState('reportPostComment', () => Promise.resolve({})),
    toggleCommentLike: viaState('toggleCommentLike', () => Promise.resolve({})),
    updateComment: viaState('updateComment', () => Promise.resolve({})),
    getDmThread: viaState('getDmThread', () => Promise.reject(new Error('thread tidak diatur'))),
    getDmThreadWith: viaState('getDmThreadWith', () => Promise.resolve({ thread: null })),
    listDmMessages: viaState('listDmMessages', empty),
    listDmThreads: viaState('listDmThreads', empty),
    markDmRead: viaState('markDmRead', () => Promise.resolve({ read: true })),
    sendDm: viaState('sendDm', () => Promise.reject(new Error('sendDm tidak diatur'))),
    setDmBlocked: viaState('setDmBlocked', () => Promise.resolve({ blocked: true })),
    startDm: viaState('startDm', () => Promise.reject(new Error('startDm tidak diatur'))),
    decideDm: viaState('decideDm', () => Promise.reject(new Error('decideDm tidak diatur'))),
  },
  calls,
);

export const soapFake = createRecordingFake(
  'soap',
  {
    getDoctorSoapHistory: async () => ({ records: state.soapHistory }),
    getSessionSoaps: async (_appointmentId: string) => ({ records: state.sessionSoaps }),
    loadSoapHistoryRecords: async () => state.soapHistory,
    readPendingSoapToken: () => null,
    readSoapShare: async (_token: string) => ({}),
    saveSoapShare: async (_token: string) => ({}),
    saveSessionSoap: async (_appointmentId: string, _recordId: string) => ({}),
    sendSessionSoap: async (_appointmentId: string, _recordId: string) => ({}),
  },
  calls,
);

export const routerFake = createRecordingFake(
  'router',
  {
    push: (_href: string) => undefined,
    replace: (_href: string) => undefined,
    refresh: () => undefined,
    back: () => undefined,
    forward: () => undefined,
    prefetch: (_href: string) => undefined,
  },
  calls,
);

// ----- fake browser, dipasang setelah `setup()` -----

export function installBrowserFakes(): () => void {
  const proto = Element.prototype as unknown as { scrollIntoView?: (arg?: unknown) => void };
  const originalScroll = proto.scrollIntoView;
  proto.scrollIntoView = function (arg?: unknown) {
    log('scrollIntoView', { id: (this as Element).id, arg });
  };
  const originalConfirm = window.confirm;
  const originalPrompt = window.prompt;
  window.confirm = (message?: string) => {
    log('window.confirm', message);
    return state.confirms.length ? (state.confirms.shift() as boolean) : true;
  };
  window.prompt = (message?: string, preset?: string) => {
    log('window.prompt', message, preset);
    return state.prompts.length ? (state.prompts.shift() as string | null) : null;
  };
  const cryptoObject = globalThis.crypto as unknown as { randomUUID?: () => string };
  const hadUuid = Object.prototype.hasOwnProperty.call(cryptoObject, 'randomUUID');
  const originalUuid = Object.getOwnPropertyDescriptor(cryptoObject, 'randomUUID');
  Object.defineProperty(cryptoObject, 'randomUUID', {
    configurable: true,
    writable: true,
    value: () => {
      uuidCounter += 1;
      return `00000000-0000-4000-8000-${String(uuidCounter).padStart(12, '0')}`;
    },
  });
  const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState');
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state.visibility });
  return () => {
    if (originalScroll) proto.scrollIntoView = originalScroll;
    else delete proto.scrollIntoView;
    window.confirm = originalConfirm;
    window.prompt = originalPrompt;
    if (hadUuid && originalUuid) Object.defineProperty(cryptoObject, 'randomUUID', originalUuid);
    else delete cryptoObject.randomUUID;
    if (visibilityDescriptor) Object.defineProperty(document, 'visibilityState', visibilityDescriptor);
    else delete (document as unknown as { visibilityState?: unknown }).visibilityState;
  };
}

// ----- driver DOM -----

export class CommunityDriver extends ScreenDriver {
  /** Isi input/textarea (tanpa label langkah bila `label` kosong). */
  async fill(selector: string, value: string, label?: string): Promise<void> {
    await this.select(selector, value, label);
  }

  async submit(selector: string, label?: string): Promise<void> {
    const found = this.root.querySelector(selector);
    if (!found) throw new Error(`form "${selector}" tidak ditemukan`);
    await this.act(() => fireEvent.submit(found), label);
  }

  async keyDown(selector: string, init: { key: string; shiftKey?: boolean }, label?: string): Promise<void> {
    const found = this.root.querySelector(selector);
    if (!found) throw new Error(`elemen "${selector}" tidak ditemukan`);
    await this.act(() => fireEvent.keyDown(found, init), label);
  }

  async clickSelector(selector: string, label?: string, index = 0): Promise<void> {
    const found = this.root.querySelectorAll(selector)[index];
    if (!found) throw new Error(`elemen "${selector}" #${index} tidak ditemukan`);
    await this.act(() => fireEvent.click(found), label);
  }

  async setFiles(selector: string, files: File[], label?: string): Promise<void> {
    const found = this.root.querySelector<HTMLInputElement>(selector);
    if (!found) throw new Error(`input file "${selector}" tidak ditemukan`);
    await this.act(() => fireEvent.change(found, { target: { files } }), label);
  }

  async check(selector: string, label?: string): Promise<void> {
    await this.clickSelector(selector, label);
  }
}

// ----- penjalan skenario -----

export interface Scenario {
  name: string;
  setup?: () => void;
  play: (d: CommunityDriver) => Promise<void>;
  /** Berjalan SETELAH unmount (jam palsu tetap aktif); apa pun yang terjadi dicatat di `calls` dan `post`. */
  afterUnmount?: () => Promise<void>;
}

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

export const MAX_STEPS = 30;

export async function runScenario<P extends object>(
  Screen: ComponentType<P>,
  props: P,
  scenario: Scenario,
): Promise<ScenarioOutput> {
  resetCommunityState();
  window.localStorage.clear();
  window.sessionStorage.clear();
  const restore = freezeEnvironment();
  let restoreBrowser: (() => void) | null = null;
  let rec: StepRecorder | null = null;
  try {
    // `setup` lebih dulu: fake browser dipasang sebelum layar dirender.
    scenario.setup?.();
    restoreBrowser = installBrowserFakes();
    const ssr = renderToString(<Screen {...props} />);
    rec = renderWithSteps(<Screen {...props} />);
    await scenario.play(new CommunityDriver(rec));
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
    restoreBrowser?.();
    restore();
  }
}

// ----- suite perbandingan golden (dipakai berkas tes; `vi.mock` tetap ada di berkas tes) -----

export function defineCommunitySuite<P extends object>(options: {
  area: string;
  title: string;
  loadScreen: () => Promise<ComponentType<P>>;
  props: P;
  scenarios: Scenario[];
}): void {
  const golden = createGoldenStore(options.area);
  let Screen: ComponentType<P>;
  beforeAll(async () => {
    // Jam dibekukan sebelum import dinamis agar efek tingkat-modul memakai waktu yang sama dengan rekaman.
    const restore = freezeEnvironment();
    try {
      Screen = await options.loadScreen();
    } finally {
      restore();
    }
  }, IMPORT_TIMEOUT_MS);
  afterAll(() => golden.flush());
  describe(options.title, () => {
    it('golden memuat tepat skenario yang ada', () => {
      if (golden.recording) return;
      expect(golden.names().sort()).toEqual(options.scenarios.map((s) => s.name).sort());
    });
    for (const scenario of options.scenarios) {
      it(scenario.name, async () => {
        const result = await runScenario(Screen, options.props, scenario);
        if (golden.recording) {
          golden.record(scenario.name, result);
          return;
        }
        const actual = toPlain(result) as typeof result;
        const expected = golden.expected(scenario.name) as typeof result;
        expect(actual.ssr, 'ssr').toEqual(expected.ssr);
        expect(actual.calls, 'calls').toEqual(expected.calls);
        expect(actual.storage, 'storage').toEqual(expected.storage);
        expect(actual.post, 'post').toEqual(expected.post);
        expect(actual.steps.length, 'jumlah langkah').toBe(expected.steps.length);
        actual.steps.forEach((step, i) => {
          const want = expected.steps[i]!;
          expect(step.label, `label langkah ${i}`).toBe(want.label);
          expect(step.html, `langkah ${i} (${want.label})`).toBe(want.html);
        });
        expect(actual).toEqual(expected);
      }, SCENARIO_TIMEOUT_MS);
    }
  });
}
