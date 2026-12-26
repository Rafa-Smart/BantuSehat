import {
  classifySleep,
  classifySpo2,
  classifyTemperature,
  type VitalClassification,
} from '@/domain/services/body-vitals-log';

export type SimpleLogInstrument = 'body_temperature' | 'spo2_log' | 'sleep_log';

interface FieldSpec { label: string; unit: string; min: number; max: number; example: string }

export interface SimpleLogConfig {
  readonly instrument: SimpleLogInstrument;
  readonly title: string;
  readonly description: string;
  readonly protocol: string;
  readonly resultKey: string;
  readonly field: FieldSpec;
  readonly extra?: FieldSpec;
  readonly classify: (value: number) => VitalClassification;
  readonly buildResult: (value: number, extra?: number) => Record<string, number>;
  readonly primaryText: (result: Record<string, unknown>) => string;
}

export const TEMPERATURE_LOG: SimpleLogConfig = {
  instrument: 'body_temperature',
  title: 'Catatan Suhu Tubuh',
  description: 'Catat suhu dari termometer. Tulis angka apa adanya, boleh pakai koma, misalnya 36,8.',
  protocol: 'oral-axilla-1',
  resultKey: 'temperature_c',
  field: { label: 'Suhu tubuh', unit: '°C', min: 30, max: 45, example: '36,8' },
  classify: classifyTemperature,
  buildResult: (v) => ({ temperature_c: v }),
  primaryText: (r) => `${String(r.temperature_c ?? '-')} °C`,
};

export const SPO2_LOG: SimpleLogConfig = {
  instrument: 'spo2_log',
  title: 'Catatan Saturasi Oksigen',
  description: 'Catat kadar oksigen dari oksimeter jari setelah duduk tenang 5 menit.',
  protocol: 'fingertip-oximeter-1',
  resultKey: 'spo2_pct',
  field: { label: 'Saturasi oksigen', unit: '%', min: 50, max: 100, example: '97' },
  extra: { label: 'Nadi', unit: 'kali/menit', min: 30, max: 220, example: '78' },
  classify: classifySpo2,
  buildResult: (v, pulse) => ({ spo2_pct: v, ...(pulse !== undefined ? { pulse_bpm: Math.round(pulse) } : {}) }),
  primaryText: (r) => `SpO₂ ${String(r.spo2_pct ?? '-')}%`,
};

export const SLEEP_LOG: SimpleLogConfig = {
  instrument: 'sleep_log',
  title: 'Catatan Tidur',
  description: 'Catat berapa jam Anda tidur semalam. Boleh pakai koma, misalnya 6,5.',
  protocol: 'self-report-1',
  resultKey: 'sleep_hours',
  field: { label: 'Lama tidur', unit: 'jam', min: 0.5, max: 24, example: '7,5' },
  extra: { label: 'Kualitas tidur 1 (buruk) sampai 5 (nyenyak)', unit: '1–5', min: 1, max: 5, example: '4' },
  classify: classifySleep,
  buildResult: (v, q) => ({ sleep_hours: v, ...(q !== undefined ? { quality: Math.round(q) } : {}) }),
  primaryText: (r) => `${String(r.sleep_hours ?? '-')} jam`,
};

export const SIMPLE_LOG_CONFIGS: Record<SimpleLogInstrument, SimpleLogConfig> = {
  body_temperature: TEMPERATURE_LOG,
  spo2_log: SPO2_LOG,
  sleep_log: SLEEP_LOG,
};
