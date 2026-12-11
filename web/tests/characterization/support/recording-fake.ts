// Fake perekam untuk modul `@/data/*` (atau composition): setiap panggilan dicatat dengan argumennya
// ke log bersama, lalu diteruskan ke implementasi skenario yang bisa diganti per skenario.

export interface RecordedCall {
  fn: string;
  args: unknown[];
}

type ModuleFn = (...args: any[]) => unknown;
type ModuleShape<T> = { [K in keyof T]: ModuleFn };

export interface RecordingFake<T extends ModuleShape<T>> {
  /** Objek yang dikembalikan factory `vi.mock`; identitas fungsinya stabil. */
  readonly exports: T;
  /**
   * Ganti sebagian implementasi untuk skenario berjalan. Selalu dihitung dari implementasi bawaan:
   * pemanggilan `use` berikutnya MENGGANTI (bukan menggabung) override sebelumnya.
   */
  use(overrides: Partial<T>): void;
  /** Kembali ke implementasi bawaan. Log tidak dikosongkan (log milik pemanggil). */
  reset(): void;
}

/** Salinan JSON argumen saat dipanggil, agar mutasi sesudahnya tidak mengubah rekaman. */
export function snapshotValue(value: unknown): unknown {
  return value === undefined ? null : JSON.parse(JSON.stringify(value));
}

export function createRecordingFake<T extends ModuleShape<T>>(
  module: string,
  defaults: T,
  log: RecordedCall[],
): RecordingFake<T> {
  let current: T = { ...defaults };
  const exports = {} as T;
  for (const key of Object.keys(defaults) as Array<keyof T & string>) {
    const wrapper: ModuleFn = (...args) => {
      log.push({ fn: `${module}.${key}`, args: args.map(snapshotValue) });
      return current[key](...args);
    };
    exports[key] = wrapper as T[typeof key];
  }
  return {
    exports,
    use(overrides) {
      current = { ...defaults, ...overrides };
    },
    reset() {
      current = { ...defaults };
    },
  };
}
