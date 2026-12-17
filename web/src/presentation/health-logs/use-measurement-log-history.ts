import { useCallback, useEffect, useState } from 'react';
import { listMeasurementRecords, type MeasurementRecordDto } from '@/composition/measurements';

type LogInstrument = 'blood_pressure_log' | 'glucose_log';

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

  const loadHistory = async () => {
    try {
      setHistory(await requestHistory());
    } catch {
      // Keep the existing history if refreshing it fails.
    }
  };

  return { history, loadHistory };
}
