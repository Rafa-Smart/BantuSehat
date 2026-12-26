import { useCallback, useEffect, useState } from 'react';
import { listMeasurementRecords, type MeasurementRecordDto } from '@/composition/measurements';

export type LogInstrument =
  | 'blood_pressure_log' | 'glucose_log' | 'anthropometry' | 'fetal_movement'
  | 'body_temperature' | 'spo2_log' | 'sleep_log';

export function useMeasurementLogHistory(instrument: LogInstrument) {
  const [history, setHistory] = useState<MeasurementRecordDto[]>([]);
  const requestHistory = useCallback(() => listMeasurementRecords(instrument, 14), [instrument]);

  useEffect(() => {
    let current = true;
    void requestHistory().then((records) => {
      if (current) setHistory(records);
    }).catch(() => {
      // The form remains available if history could not be loaded.
    });
    return () => { current = false; };
  }, [requestHistory]);

  const loadHistory = useCallback(async () => {
    try {
      setHistory(await requestHistory());
    } catch {
      // Keep the existing history if refreshing it fails.
    }
  }, [requestHistory]);

  return { history, loadHistory };
}
