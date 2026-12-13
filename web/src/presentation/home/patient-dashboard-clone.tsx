"use client";

import Link from "next/link";
import Image from "next/image";
import type { DashboardSummary } from "@/domain/entities/home-dashboard";
import { HomeDashboard } from "./home-dashboard";
import "./patient-dashboard-clone.css";
import { asset } from './patient-dashboard-shared';
import { usePatientDashboard } from './use-patient-dashboard';
import { renderWeekSchedule, renderSoapPreviewCard, DashboardDesktopGrid, DashboardMobileView } from './patient-dashboard-sections';

export function PatientDashboardClone({
  initialSummary,
}: {
  initialSummary: DashboardSummary;
}) {
  const { router, summary, soap, soapRecord, lastScreening, now, selected, setSelected, weekOpen, setWeekOpen, soapOpen, setSoapOpen, query, setQuery, searchRef, dates, selectedDate, agenda, dayAgenda, nextVisit, searchResults, greeting, soapDate } = usePatientDashboard(initialSummary);
  const week = renderWeekSchedule({ dates, selected, setSelected, setWeekOpen, agenda, weekOpen, selectedDate, now, dayAgenda });
  const soapCard = renderSoapPreviewCard({ soap, soapDate, setSoapOpen, soapOpen, soapRecord });
  const feature = (
    href: string,
    img: string,
    title: string,
    description: string,
  ) => (
    <Link href={href} className="hc-feature" key={title}>
      <Image width={400} height={400} unoptimized src={asset(img)} alt="" />
      <b>{title}</b>
      <small>{description}</small>
    </Link>
  );
  return (
    <div className="healty-dashboard">
      <main className="hc-content">
        <div className="hc-desktop">
          <label className="hc-search">
            ⌕{" "}
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && searchResults[0])
                  router.push(searchResults[0].href);
              }}
              placeholder="Cari skrining, konsultasi, obat, atau panduan kesehatan..."
            />
            <kbd>Ctrl K</kbd>
          </label>
          {query.trim() && (
            <div
              className="hc-search-results"
              role="listbox"
              aria-label="Hasil pencarian"
            >
              {searchResults.length ? (
                searchResults.map((item) => (
                  <Link
                    href={item.href}
                    key={item.label}
                    onClick={() => setQuery("")}
                  >
                    {item.label} →
                  </Link>
                ))
              ) : (
                <span>Tidak ada fitur yang cocok.</span>
              )}
            </div>
          )}
          <DashboardDesktopGrid greeting={greeting} week={week} soapRecord={soapRecord} summary={summary} nextVisit={nextVisit} lastScreening={lastScreening} soapCard={soapCard} feature={feature} />
        </div>
        <DashboardMobileView now={now} greeting={greeting} week={week} soapCard={soapCard} feature={feature} />
        <details className="hc-more">
          <summary>Fitur BantuSehat lainnya</summary>
          <HomeDashboard initialSummary={initialSummary} />
        </details>
      </main>
    </div>
  );
}

