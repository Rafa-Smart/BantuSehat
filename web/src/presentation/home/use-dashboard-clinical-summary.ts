'use client';

import { useEffect, useState } from 'react';
import { communityRequest, type Appointment } from '@/composition/community';
import { ScreeningRepositoryImpl } from '@/composition/screening';
import { loadSoapHistoryRecord, loadSoapHistorySummaries } from '@/composition/soap';
import type { SoapHistorySummary, SoapRecord } from '@/domain/entities/soap';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';

export function useDashboardClinicalSummary() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [soap, setSoap] = useState<SoapHistorySummary | null>(null);
  const [soapRecord, setSoapRecord] = useState<SoapRecord | null>(null);
  const [lastScreening, setLastScreening] = useState<string | null>(null);
  const [loadingAppointments, setLoadingAppointments] = useState(true);
  const [loadingSoap, setLoadingSoap] = useState(true);
  const [loadingScreening, setLoadingScreening] = useState(true);

  useEffect(() => {
    let live = true;
    const loadSoap = async () => {
      const items = await loadSoapHistorySummaries();
      if (!live) return;
      const latest = [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] ?? null;
      setSoap(latest);
      if (!latest) return;
      const payload = await loadSoapHistoryRecord(latest.recordId);
      if (live) setSoapRecord(parseSoapPreviewResponse(payload));
    };

    void loadSoap().catch(() => {}).finally(() => {
      if (live) setLoadingSoap(false);
    });
    void communityRequest<Appointment[]>('/appointments').then((items) => {
      if (live) setAppointments(items);
    }).catch(() => {}).finally(() => {
      if (live) setLoadingAppointments(false);
    });
    void new ScreeningRepositoryImpl().getHistory().then(({ records }) => {
      if (!live) return;
      const latest = [...records].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
      setLastScreening(latest?.createdAt ?? null);
    }).catch(() => {}).finally(() => {
      if (live) setLoadingScreening(false);
    });

    return () => { live = false; };
  }, []);

  return { appointments, soap, soapRecord, lastScreening, loadingAppointments, loadingSoap, loadingScreening };
}
