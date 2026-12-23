'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { appendScanToJourney, type ClinicalJourney, type JourneyScanTab } from '@/domain/entities/clinical-journey';
import { readActiveJourney, writeActiveJourney } from '@/composition/journey';
import { useActiveJourney } from '@/presentation/journey/use-active-journey';
import { ScannerRepositoryImpl, buildLabChatHandoff, buildSkinChatHandoff, buildWoundChatHandoff, type ScanChatHandoff } from '@/composition/scanner';
import type { IScannerRepository } from '@/domain/repositories/scanner-repository';
import type { SkinScanHistoryItem, WoundScanHistoryItem } from '@/domain/entities/scanner';
import type { ReminderData } from '@/presentation/chat/reminder-suggestion-dialog';
import { useScannerLab } from './use-scanner-lab';
import { useScannerSkin } from './use-scanner-skin';
import { useScannerWound } from './use-scanner-wound';
import { useScanProfilePreference } from './use-scan-profile-preference';
import { resolveScannerReturnHref } from './scanner-hub-screen';

/** Tab Pindai untuk detak jantung (kamera PPG), setara Flutter `heartRateScannerTab`. */
export const HEART_RATE_SCANNER_TAB = 3;

export interface ScannerHubProps {
  repository?: IScannerRepository;
  initialTab?: number;
  onNavigateToRadar?: () => void;
  onScheduleReminder?: (data: ReminderData) => void;
}

/** Semua state dan handler layar Scanner; dipanggil oleh ScannerHubScreen. */
export function useScannerHub({ repository, initialTab = 0, onNavigateToRadar, onScheduleReminder }: ScannerHubProps) {
  const router = useRouter();
  const activeJourney = useActiveJourney();
  const repo = useMemo(() => repository ?? new ScannerRepositoryImpl(), [repository]);
  const resultsRef = useRef<HTMLDivElement>(null);
  const scrollToResults = () => setTimeout(() => { resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 100);

  const [currentTab, setCurrentTab] = useState<number>(initialTab);
  const [arrivalFrom, setArrivalFrom] = useState<string | null>(null);
  const [arrivalRecordId, setArrivalRecordId] = useState<string | null>(null);
  const [skinHistory, setSkinHistory] = useState<SkinScanHistoryItem[]>([]);
  const [woundHistory, setWoundHistory] = useState<WoundScanHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  const recordScanProgress = (tab: JourneyScanTab, recordIds: readonly string[], highlight: string) => {
    const current = readActiveJourney();
    if (current) writeActiveJourney(appendScanToJourney(current, { tab, recordIds, highlight }));
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam === 'derma' || tabParam === 'kulit') setCurrentTab(1);
      else if (tabParam === 'wound' || tabParam === 'luka') setCurrentTab(2);
      else if (tabParam === 'lab') setCurrentTab(0);
      else if (tabParam === 'detak-jantung' || tabParam === 'jantung') setCurrentTab(HEART_RATE_SCANNER_TAB);
      setArrivalFrom(params.get('from'));
      setArrivalRecordId(params.get('record'));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (currentTab !== 1 && currentTab !== 2) return;
    let active = true;
    queueMicrotask(() => { if (!active) return; setHistoryLoading(true); setHistoryError(null); });
    const request = currentTab === 1 ? repo.listSkinScanHistory(20) : repo.listWoundScanHistory(20);
    request
      .then((items) => { if (!active) return; if (currentTab === 1) setSkinHistory(items as SkinScanHistoryItem[]); else setWoundHistory(items as WoundScanHistoryItem[]); })
      .catch((err: unknown) => { if (active) setHistoryError(err instanceof Error ? err.message : 'Riwayat scan gagal dimuat.'); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [currentTab, historyRefreshKey, repo]);

  const onHistoryRefresh = () => setHistoryRefreshKey((v) => v + 1);
  const lab = useScannerLab({ repo, activeJourney, onProgress: recordScanProgress, onScrollToResults: scrollToResults });
  const [includeProfile, setIncludeProfile] = useScanProfilePreference();
  const skin = useScannerSkin({ repo, activeJourney, includeProfile, onProgress: recordScanProgress, onScrollToResults: scrollToResults, onHistoryRefresh });
  const wound = useScannerWound({ repo, activeJourney, includeProfile, onProgress: recordScanProgress, onScrollToResults: scrollToResults, onHistoryRefresh, onScheduleReminder });

  const handleTabChange = (index: number) => setCurrentTab(index);
  const handleRadarNavigation = () => { if (onNavigateToRadar) onNavigateToRadar(); else router.push('/app/radar'); };

  const activeSelectedFile = currentTab === 0 ? lab.labFile : currentTab === 1 ? skin.skinFile : wound.woundFile;
  const isScanningActive = currentTab === 0 ? lab.isScanningLab : currentTab === 1 ? skin.isScanningSkin : currentTab === 2 ? wound.isScanningWound : false;
  const handleActiveFileSelected = (file: File) => { if (currentTab === 0) lab.handleSelectLabFile(file); else if (currentTab === 1) skin.handleSelectSkinFile(file); else wound.handleSelectWoundFile(file); };
  const handleActiveClearFile = () => { if (currentTab === 0) lab.handleClearLabFile(); else if (currentTab === 1) skin.handleClearSkinFile(); else wound.handleClearWoundFile(); };
  const handleActiveAnalyze = (preparedFile?: File) => { if (currentTab === 0) lab.handleAnalyzeLab(); else if (currentTab === 1) skin.handleAnalyzeSkin(preparedFile); else wound.handleAnalyzeWound(preparedFile); };

  const screeningReturnHref = resolveScannerReturnHref(arrivalFrom, arrivalRecordId, activeJourney);
  const activeChatHandoff: Omit<ScanChatHandoff, 'createdAt'> | null =
    currentTab === 0 && lab.labResult ? buildLabChatHandoff(lab.labResult)
    : currentTab === 1 && skin.skinResult ? buildSkinChatHandoff(skin.skinResult)
    : currentTab === 2 && wound.woundResult ? buildWoundChatHandoff(wound.woundResult)
    : null;

  return {
    currentTab, resultsRef, activeJourney, screeningReturnHref, activeChatHandoff, includeProfile, setIncludeProfile,
    skinHistory, woundHistory, historyLoading, historyError,
    activeSelectedFile, isScanningActive,
    handleTabChange, handleRadarNavigation, handleActiveFileSelected, handleActiveClearFile, handleActiveAnalyze, onHistoryRefresh,
    lab, skin, wound,
  };
}
