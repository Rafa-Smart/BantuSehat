'use client';

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { HomeDashboardRepositoryImpl } from "@/composition/home";
import { readAdherenceLogs, readPatientReminders } from "@/composition/reminders";
import type { PatientAdherenceLog, PatientReminder } from "@/domain/entities/reminder";
import type { DashboardSummary } from "@/domain/entities/home-dashboard";
import { nav, weekDates, displayDate } from './patient-dashboard-shared';
import { buildWeekAgenda } from './patient-dashboard-agenda';
import { useDashboardClinicalSummary } from './use-dashboard-clinical-summary';

const searchDestinations = [
  ...nav.map(([label, href]) => ({ label, href })),
  { label: 'Tes Mata', href: '/app/tes-penglihatan' },
  { label: 'Tes Pendengaran', href: '/app/tes-pendengaran' },
  { label: 'Detak Jantung', href: '/app/detak-jantung' },
  { label: 'Diabetes Melitus', href: '/app/skrining?module=diabetes' },
  { label: 'Demam Berdarah', href: '/app/skrining?module=dengue' },
  { label: 'Chat dengan Bino', href: '/app/chat' },
];

export function usePatientDashboard(initialSummary: DashboardSummary) {
  const router = useRouter();
  const [summary, setSummary] = useState(initialSummary);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [reminders, setReminders] = useState<PatientReminder[]>([]);
  const [adherenceLogs, setAdherenceLogs] = useState<PatientAdherenceLog[]>([]);
  const clinical = useDashboardClinicalSummary();
  const { appointments, soap } = clinical;
  const [now, setNow] = useState<Date | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [weekOpen, setWeekOpen] = useState(false);
  const [soapOpen, setSoapOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  // Popover agenda: tutup saat klik di luar atau tekan Escape. Listener hanya terpasang selagi terbuka.
  useEffect(() => {
    if (!weekOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest?.(".hc-agenda-wrap, .hc-days")) setWeekOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setWeekOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [weekOpen]);

  useEffect(() => {
    const current = new Date();
    queueMicrotask(() => {
      setNow(current);
      setSelected((current.getDay() + 6) % 7);
    });
    let live = true;
    let refreshVersion = 0;
    const updateLocalSchedule = () => {
      setReminders(readPatientReminders());
      setAdherenceLogs(readAdherenceLogs());
    };
    const refresh = () => {
      const version = ++refreshVersion;
      void new HomeDashboardRepositoryImpl().getSummary().then((v) => {
        if (live && version === refreshVersion) {
          setSummary(v);
          updateLocalSchedule();
        }
      }).catch(() => {}).finally(() => {
        if (live && version === refreshVersion) setLoadingSummary(false);
      });
      if (live) updateLocalSchedule();
    };
    refresh();
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("healty:reminders-updated", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("keydown", onKey);
    return () => {
      live = false;
      window.removeEventListener("healty:reminders-updated", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  const dates = useMemo(() => (now ? weekDates(now) : []), [now]);
  const selectedDate = dates[selected ?? 0];
  const weekAgenda = useMemo(
    () => buildWeekAgenda(dates, reminders, appointments, adherenceLogs),
    [dates, reminders, appointments, adherenceLogs],
  );
  const dayAgenda = weekAgenda[selected ?? 0] ?? [];
  const nextVisit = useMemo(() => {
    if (!now) return undefined;
    const nowMs = now.getTime();
    let earliest = Infinity;
    return appointments.reduce<(typeof appointments)[number] | undefined>((next, appointment) => {
      if (appointment.status !== 'confirmed' || !appointment.doctor_slots?.starts_at) return next;
      const start = Date.parse(appointment.doctor_slots.starts_at);
      if (!(start >= nowMs && start < earliest)) return next;
      earliest = start;
      return appointment;
    }, undefined);
  }, [appointments, now]);
  const normalizedQuery = query.trim().toLowerCase();
  const searchResults = normalizedQuery
    ? searchDestinations.filter((item) => item.label.toLowerCase().includes(normalizedQuery))
    : [];
  const greeting = now
    ? `Selamat ${now.getHours() < 11 ? "pagi" : now.getHours() < 15 ? "siang" : now.getHours() < 18 ? "sore" : "malam"}`
    : "Selamat datang";
  const soapDate = displayDate(soap?.createdAt);
  return { ...clinical, router, summary, loadingSummary, now, selected, setSelected, weekOpen, setWeekOpen, soapOpen, setSoapOpen, query, setQuery, searchRef, dates, selectedDate, weekAgenda, dayAgenda, nextVisit, searchResults, greeting, soapDate };
}
