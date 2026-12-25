import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ScreeningQuestion } from '@/domain/entities/screening';
import { toggleMultiValue } from '@/domain/services/screening-flow';
import { mapScreeningQuestion } from '@/data/screening/screening-mappers';
import {
  InterviewFooter,
  InterviewNumberInput,
  InterviewQuestionCard,
} from '@/presentation/screening/components/screening-interview-parts';

const question = (patch: Partial<ScreeningQuestion> = {}): ScreeningQuestion => ({
  id: 'q',
  type: 'single',
  textDoctorStyle: 'Pembeda klinis: apakah ada disuria?',
  textPlain: 'Apakah terasa perih saat buang air kecil?',
  options: [],
  ...patch,
});

describe('toggleMultiValue', () => {
  it('memilih "tidak ada" membatalkan pilihan lain', () => {
    expect(toggleMultiValue(['a', 'b'], 'none')).toEqual(['none']);
  });

  it('memilih gejala membatalkan "tidak ada"', () => {
    expect(toggleMultiValue(['none'], 'a')).toEqual(['a']);
  });

  it('memilih ulang menghapus pilihan', () => {
    expect(toggleMultiValue(['a', 'b'], 'a')).toEqual(['b']);
    expect(toggleMultiValue(['none'], 'none')).toEqual([]);
  });
});

describe('InterviewQuestionCard', () => {
  it('menampilkan bahasa awam sebagai kalimat utama dan istilah medis sebagai pendamping', () => {
    const html = renderToStaticMarkup(<InterviewQuestionCard currentQuestion={question()} />);
    expect(html).toContain('Apakah terasa perih saat buang air kecil?');
    expect(html).toContain('Istilah dokter: Pembeda klinis');
  });

  it('memakai teks dokter bila teks awam kosong atau sama', () => {
    const empty = renderToStaticMarkup(
      <InterviewQuestionCard currentQuestion={question({ textPlain: '' })} />,
    );
    expect(empty).toContain('Pembeda klinis: apakah ada disuria?');
    expect(empty).not.toContain('Istilah dokter');
    const same = renderToStaticMarkup(
      <InterviewQuestionCard currentQuestion={question({ textPlain: 'Pembeda klinis: apakah ada disuria?' })} />,
    );
    expect(same).not.toContain('Istilah dokter');
  });
});

function isDisabled(html: string, label: string): boolean {
  const button = html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`));
  expect(button).not.toBeNull();
  return /disabled=""/.test(button?.[0] ?? '');
}

describe('InterviewNumberInput', () => {
  const render = (q: ScreeningQuestion, value: number) =>
    renderToStaticMarkup(
      <InterviewNumberInput
        question={q}
        numericInput={value}
        onChangeNumericInput={() => undefined}
        onCommitNumericAnswer={() => undefined}
      />,
    );

  it('menampilkan satuan dan rentang dari pertanyaan', () => {
    const html = render(question({ type: 'number', min: 1, max: 14, unit: 'hari' }), 3);
    expect(html).toContain('1 – 14 hari');
    expect(html).toContain('hari</span>');
  });

  it('menonaktifkan tombol tambah di batas atas dan kurangi di batas bawah', () => {
    const q = question({ type: 'number', min: 1, max: 14, unit: 'hari' });
    expect(isDisabled(render(q, 14), 'Tambah hari')).toBe(true);
    expect(isDisabled(render(q, 13), 'Tambah hari')).toBe(false);
    expect(render(q, 99)).toContain('>14</span>');
    expect(isDisabled(render(q, 1), 'Kurangi hari')).toBe(true);
    expect(isDisabled(render(q, 2), 'Kurangi hari')).toBe(false);
  });
});

describe('InterviewFooter', () => {
  it('tidak lagi menawarkan tombol "tidak tahu" atau "lewati" yang tidak berfungsi', () => {
    const html = renderToStaticMarkup(<InterviewFooter canGoBack onGoBack={() => undefined} />);
    expect(html).toContain('Pertanyaan Sebelumnya');
    expect(html).not.toMatch(/Tidak Tahu|Lewati/i);
  });
});

describe('mapScreeningQuestion', () => {
  it('membaca batas angka dari backend', () => {
    const mapped = mapScreeningQuestion({
      id: 'fever_day', type: 'number', min: 1, max: 14, unit: 'hari',
      text_doctor_style: 'a', text_plain: 'b', options: [],
    });
    expect([mapped?.min, mapped?.max, mapped?.unit]).toEqual([1, 14, 'hari']);
  });
});
