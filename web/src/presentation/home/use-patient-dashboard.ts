'use client';

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { HomeDashboardRepositoryImpl } from "@/composition/home";
import { loadSoapHistorySummaries, loadSoapHistoryRecord } from "@/composition/soap";
import { parseSoapPreviewResponse } from "@/domain/soap/soap-preview-parser";
import { ScreeningRepositoryImpl } from "@/composition/screening";
import { readPatientReminders } from "@/composition/reminders";
import { communityRequest, type Appointment } from "@/composition/community";
import { type PatientReminder } from "@/domain/entities/reminder";
import type { SoapHistorySummary, SoapRecord } from "@/domain/entities/soap";
import type { DashboardSummary } from "@/domain/entities/home-dashboard";
import { nav, weekDates, displayDate, type Agenda } from './patient-dashboard-shared';
import { buildDayAgenda } from './patient-dashboard-agenda';

export function usePatientDashboard(initialSummary: DashboardSummary) {
  const router = useRouter();
  const [summary, setSummary] = useState(initialSummary);
  const [reminders, setReminders] = useState<PatientReminder[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [soap, setSoap] = useState<SoapHistorySummary | null>(null);
  const [soapRecord, setSoapRecord] = useState<SoapRecord | null>(null);
  const [lastScreening, setLastScreening] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [weekOpen, setWeekOpen] = useState(false);
  const [soapOpen, setSoapOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const current = new Date();
    queueMicrotask(() => {
      setNow(current);
      setSelected((current.getDay() + 6) % 7);
    });
    let live = true;
    const refresh = () => {
      void new HomeDashboardRepositoryImpl().getSummary().then((v) => {
        if (live) setSummary(v);
      });
      if (live) setReminders(readPatientReminders());
    };
    refresh();
    void loadSoapHistorySummaries()
      .then((items) => {
        const latest =
          [...items].sort(
            (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
          )[0] ?? null;
        if (live) setSoap(latest);
        if (latest)
          void loadSoapHistoryRecord(latest.recordId)
            .then((raw) => {
              if (live) setSoapRecord(parseSoapPreviewResponse(raw));
            })
            .catch(() => {});
      })
      .catch(() => {});
    void communityRequest<Appointment[]>("/appointments")
      .then((items) => {
        if (live) setAppointments(items);
      })
      .catch(() => {});
    void new ScreeningRepositoryImpl()
      .getHistory()
      .then((result) => {
        if (live)
          setLastScreening(
            [...result.records].sort(
              (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
            )[0]?.createdAt ?? null,
          );
      })
      .catch(() => {});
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
  const agenda = (date: Date): Agenda[] => buildDayAgenda(date, reminders, appointments);
  const dayAgenda = selectedDate ? agenda(selectedDate) : [];
  const nextVisit = appointments
    .filter(
      (a) =>
        a.status === "confirmed" &&
        a.doctor_slots?.starts_at &&
        new Date(a.doctor_slots.starts_at) >= (now ?? new Date()),
    )
    .sort(
      (a, b) =>
        Date.parse(a.doctor_slots!.starts_at) -
        Date.parse(b.doctor_slots!.starts_at),
    )[0];
  const searchDestinations = [
    ...nav.map(([label, href]) => ({ label, href })),
    { label: "Tes Mata", href: "/app/tes-penglihatan" },
    { label: "Tes Pendengaran", href: "/app/tes-pendengaran" },
    { label: "Diabetes Melitus", href: "/app/skrining?module=diabetes" },
    { label: "Demam Berdarah", href: "/app/skrining?module=dengue" },
    { label: "Chat dengan Bino", href: "/app/chat" },
  ];
  const searchResults = query.trim()
    ? searchDestinations.filter((item) =>
        item.label.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : [];
  const greeting = now
    ? `Selamat ${now.getHours() < 11 ? "pagi" : now.getHours() < 15 ? "siang" : now.getHours() < 18 ? "sore" : "malam"}`
    : "Selamat datang";
  const soapDate = displayDate(soap?.createdAt);
  return { router, summary, soap, soapRecord, lastScreening, now, selected, setSelected, weekOpen, setWeekOpen, soapOpen, setSoapOpen, query, setQuery, searchRef, dates, selectedDate, agenda, dayAgenda, nextVisit, searchResults, greeting, soapDate };
}
