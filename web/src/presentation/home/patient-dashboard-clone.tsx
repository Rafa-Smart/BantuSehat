"use client";

import Link from "next/link";
import Image from "next/image";
import type { DashboardSummary } from "@/domain/entities/home-dashboard";
import { DashboardExtraFeatures } from './dashboard-extra-features';
import { DashboardSoapPreview } from './dashboard-soap-preview';
import { DashboardWeekSchedule } from './dashboard-week-schedule';
import { WorkspacePageHeader, workspacePrimaryAction } from '../workspace/workspace-page-header';
import "./patient-dashboard-clone.css";
import { asset } from './patient-dashboard-shared';
import { usePatientDashboard } from './use-patient-dashboard';
import { DashboardOverview } from './patient-dashboard-sections';

export function PatientDashboardClone({
  initialSummary,
}: {
  initialSummary: DashboardSummary;
}) {
  const {
    router, summary, soap, soapRecord, lastScreening, now, selected, setSelected, weekOpen,
    setWeekOpen, soapOpen, setSoapOpen, query, setQuery, searchRef, dates, selectedDate, weekAgenda,
    dayAgenda, nextVisit, searchResults, greeting, soapDate, loadingSummary, loadingAppointments,
    loadingSoap, loadingScreening,
  } = usePatientDashboard(initialSummary);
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
      <div className="space-y-4 sm:space-y-5">
        <WorkspacePageHeader
          title="Beranda"
          eyebrow={now?.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
          description={greeting}
          actions={<Link href="/app/skrining" className={workspacePrimaryAction}>Mulai skrining <span aria-hidden="true">→</span></Link>}
        />
        <div className="relative">
          <label className="hc-search">
            ⌕{" "}
            <input
              aria-label="Cari fitur kesehatan"
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && searchResults[0])
                  router.push(searchResults[0].href);
              }}
              placeholder="Cari skrining, konsultasi, atau obat"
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
        </div>
        <DashboardOverview
          week={<DashboardWeekSchedule {...{ dates, selected, setSelected, setWeekOpen, weekAgenda, weekOpen, selectedDate, now, dayAgenda }} loading={loadingSummary || loadingAppointments} />}
          soapCard={<DashboardSoapPreview {...{ soap, soapDate, setSoapOpen, soapOpen, soapRecord }} loading={loadingSoap} />}
          {...{ soapRecord, summary, nextVisit, lastScreening, feature, loadingSummary, loadingAppointments, loadingSoap, loadingScreening }}
        />
        <DashboardExtraFeatures initialSummary={initialSummary} />
      </div>
    </div>
  );
}

