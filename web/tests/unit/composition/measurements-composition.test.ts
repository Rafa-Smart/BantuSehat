import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/measurements';
import * as measurementClient from '@/data/measurements/measurement-client';
import * as calibration from '@/data/measurements/display-calibration-store';
import * as heartRate from '@/data/measurements/heart-rate-client';
import { expectOnlyExports, expectSameExports, type ReexportSource } from './reexport-assertions';

const SOURCES: readonly ReexportSource[] = [
  [measurementClient, ['createUuidV4', 'deleteMeasurementRecord', 'listMeasurementRecords', 'saveMeasurementRecord']],
  [calibration, ['REFERENCE_CARD_WIDTH_MM', 'readDisplayCalibration', 'saveDisplayCalibration']],
  [heartRate, ['deleteHeartRateRecord', 'loadHeartRateRecords', 'saveManualHeartRate']],
];

describe('composition pengukuran', () => {
  it('meneruskan ekspor data pengukuran yang sama persis', () => {
    expectSameExports(composition, SOURCES);
    expect(composition.REFERENCE_CARD_WIDTH_MM).toBe(85.6);
  });

  it('tidak mengekspor nama lain', () => {
    expectOnlyExports(composition, SOURCES);
  });
});
