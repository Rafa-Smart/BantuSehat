'use client';

import Link from "next/link";
import Image from "next/image";
import type { Appointment } from "@/composition/community";
import { localDateISO } from "@/domain/entities/reminder";
import type { SoapHistorySummary, SoapRecord } from "@/domain/entities/soap";
import type { DashboardSummary } from "@/domain/entities/home-dashboard";
import { type Agenda, asset, dayNames, fullDay, fullDate, shortDate, chevron, soapHref, displayDate } from './patient-dashboard-shared';

/** Dievaluasi sekali per render induk (dipakai di tampilan desktop dan seluler). */
export function renderWeekSchedule({ dates, selected, setSelected, setWeekOpen, agenda, weekOpen, selectedDate, now, dayAgenda }: { dates: Date[]; selected: number | null; setSelected: React.Dispatch<React.SetStateAction<number | null>>; setWeekOpen: React.Dispatch<React.SetStateAction<boolean>>; agenda: (date: Date) => Agenda[]; weekOpen: boolean; selectedDate: Date | undefined; now: Date | null; dayAgenda: Agenda[] }) {
  return (
    <>
      <section className="hc-week hc-card" aria-label="Jadwal minggu ini">
        <div className="hc-week-head">
          <h2>Jadwal Minggu Ini</h2>
          <time>
            {dates.length
              ? `${shortDate.format(dates[0])} – ${fullDate.format(dates[6])}`
              : ""}
          </time>
        </div>
        <div className="hc-days">
          {dates.map((date, i) => (
            <button
              type="button"
              key={localDateISO(date)}
              className={selected === i ? "active" : ""}
              aria-pressed={selected === i}
              onClick={() => {
                setSelected(i);
                setWeekOpen(true);
              }}
            >
              <small>{dayNames[date.getDay()]}</small>
              <b>{date.getDate()}</b>
              <i className={agenda(date).length ? "has-agenda" : ""} />
            </button>
          ))}
        </div>
        <button
          className="hc-week-toggle"
          aria-expanded={weekOpen}
          onClick={() => setWeekOpen((v) => !v)}
        >
          {selectedDate && now && localDateISO(selectedDate) === localDateISO(now)
            ? "Hari ini"
            : selectedDate
              ? fullDay.format(selectedDate)
              : "Agenda"}{" "}
          · {dayAgenda.length} agenda <span>{weekOpen ? "⌃" : "⌄"}</span>
        </button>
        <div className={`hc-agenda ${weekOpen ? "open" : ""}`}>
          <div className="hc-agenda-title">
            <b>{selectedDate ? fullDay.format(selectedDate) : "Agenda"}</b>
            <span>{dayAgenda.length} agenda</span>
          </div>
          {dayAgenda.length ? (
            dayAgenda.map((a) => (
              <Link key={a.id} href={a.href} className="hc-agenda-row">
                <time>{a.time}</time>
                <span>
                  <b>{a.title}</b>
                  <small>
                    {a.kind === "obat"
                      ? a.done
                        ? "Sudah dicatat"
                        : "Buka pengingat untuk mencatat"
                      : "Via aplikasi"}
                  </small>
                </span>
                <span>{a.done ? "✓" : chevron}</span>
              </Link>
            ))
          ) : (
            <p className="hc-empty">Belum ada jadwal pada hari ini.</p>
          )}
        </div>
      </section>
    </>
  );
}

/** Dievaluasi sekali per render induk (dipakai di tampilan desktop dan seluler). */
export function renderSoapPreviewCard({ soap, soapDate, setSoapOpen, soapOpen, soapRecord }: { soap: SoapHistorySummary | null; soapDate: string; setSoapOpen: React.Dispatch<React.SetStateAction<boolean>>; soapOpen: boolean; soapRecord: SoapRecord | null }) {
  return (
    <>
      <section className="hc-soap hc-card">
        <div className="hc-soap-head">
          <div>
            <h2>Catatan SOAP</h2>
            <small>{soap ? `Terbaru · ${soapDate}` : "Belum ada catatan"}</small>
          </div>
          <Link
            href={soapHref(soap)}
            aria-label="Buka catatan SOAP dan bagikan QR"
            className="hc-qr"
          >
            ▦
          </Link>
        </div>
        {soap ? (
          <>
            <button
              type="button"
              className="hc-soap-toggle"
              onClick={() => setSoapOpen((v) => !v)}
              aria-expanded={soapOpen}
            >
              <span className="hc-soap-badges">
                <i>S</i>
                <i>O</i>
                <i>A</i>
                <i>P</i>
              </span>
              <span>{soap.clinicalSummary || soap.chiefComplaint}</span>
              <b>{soapOpen ? "⌃" : "⌄"}</b>
            </button>
            {soapRecord && (
              <div className={`hc-soap-detail ${soapOpen ? "open" : ""}`}>
                <p>
                  <b>S · Subjektif:</b> {soapRecord.subjective.chiefComplaint}
                </p>
                <p>
                  <b>O · Objektif:</b>{" "}
                  {soapRecord.objective.summary || "Belum ada hasil pemeriksaan."}
                </p>
                <p>
                  <b>A · Asesmen:</b>{" "}
                  {soapRecord.assessment.clinicalImpression ||
                    "Belum ada asesmen."}
                </p>
                <p>
                  <b>P · Rencana:</b>{" "}
                  {soapRecord.plan.referralRecommendation ||
                    soapRecord.plan.firstAidAction ||
                    "Belum ada rencana."}
                </p>
              </div>
            )}
          </>
        ) : (
          <p className="hc-empty">Catatan SOAP akan muncul setelah disimpan.</p>
        )}
        <Link href={soapHref(soap)} className="hc-soap-more">
          Buka catatan lengkap {chevron}
        </Link>
      </section>
    </>
  );
}

export function DashboardDesktopGrid({ greeting, week, soapRecord, summary, nextVisit, lastScreening, soapCard, feature }: { greeting: string; week: React.JSX.Element; soapRecord: SoapRecord | null; summary: DashboardSummary; nextVisit: Appointment | undefined; lastScreening: string | null; soapCard: React.JSX.Element; feature: (href: string, img: string, title: string, description: string) => React.JSX.Element }) {
  return (
    <>
      <div className="hc-desktop-grid">
        <section className="hc-welcome">
          <div className="hc-hero-main">
            <div className="hc-welcome-copy">
              <h1>{greeting}! 👋</h1>
              <p>
                Jaga kesehatanmu hari ini bersama
                <br />
                Bino, asisten kesehatan pribadimu.
              </p>
            </div>
          </div>
          <div className="hc-hero-footer">
            <Link href="/app/skrining">Mulai skrining →</Link>
            <div className="hc-hero-mascot-base" aria-hidden="true" />
          </div>
          <Image
            width={341}
            height={457}
            unoptimized
            src={asset("67925a58")}
            alt="Bino 3D melambaikan tangan"
            className="hc-welcome-mascot"
          />
        </section>
        {week}
        <h2 className="hc-summary-title">
          ▤ &nbsp; Ringkasan Kesehatan Anda
        </h2>
        <div className="hc-stats">
          <Link href="/app/catatan" className="hc-stat">
            <span>♡</span>
            <div>
              Kondisi Umum
              <b>
                {soapRecord?.assessment.clinicalImpression ||
                  "Belum dinilai"}
              </b>
            </div>
          </Link>
          <Link href="/app/pengingat" className="hc-stat">
            <span>◇</span>
            <div>
              Obat Aktif<b>{summary.activeRemindersCount} jenis</b>
            </div>
          </Link>
          <Link href="/app/konsultasi" className="hc-stat">
            <span>▦</span>
            <div>
              Jadwal Berikutnya
              <b>
                {nextVisit?.doctor_slots
                  ? displayDate(nextVisit.doctor_slots.starts_at)
                  : summary.nextReminder
                    ? displayDate(summary.nextReminder.scheduledDateTimeIso)
                    : "Belum ada"}
              </b>
            </div>
          </Link>
          <Link href="/app/skrining" className="hc-stat">
            <span>♧</span>
            <div>
              Skrining Terakhir<b>{displayDate(lastScreening)}</b>
            </div>
          </Link>
        </div>
        <section className="hc-activity hc-card">
          <h2>▷ &nbsp; Lanjutkan Aktivitas</h2>
          <Link href="/app/tes-penglihatan">
            <span>◉</span>
            <span>
              <b>Skrining Mata</b>
              <small>Cek ketajaman & warna penglihatan</small>
            </span>
            {chevron}
          </Link>
        </section>
        <section className="hc-doctor hc-card">
          <Image
            width={342}
            height={600}
            unoptimized
            src={asset("12e6fa55")}
            alt="Bino 3D berjas dokter"
            className="hc-doctor-mascot"
          />
          <div>
            <h2>Konsultasi dengan Dokter</h2>
            <p>
              Konsultasi online kapan saja,
              <br />
              di mana saja.
            </p>
            <Link href="/app/konsultasi">Mulai Konsultasi →</Link>
          </div>
        </section>
        {soapCard}
        <section className="hc-group hc-card">
          <header>
            <h2>♧ &nbsp; Deteksi Dini</h2>
            <Link href="/app/deteksi-dini">Lihat lengkap →</Link>
          </header>
          <div>
            {feature(
              "/app/tes-penglihatan",
              "510eb3ce",
              "Tes Mata",
              "Ketajaman & buta warna",
            )}
            {feature(
              "/app/tes-pendengaran",
              "7a1adb45",
              "Tes Pendengaran",
              "Deteksi gangguan dengar",
            )}
          </div>
        </section>
        <section className="hc-group hc-card">
          <header>
            <h2>▢ &nbsp; Wawancara</h2>
            <Link href="/app/skrining">Lihat lengkap →</Link>
          </header>
          <div>
            {feature(
              "/app/skrining?module=diabetes",
              "b17421e2",
              "Diabetes Melitus",
              "Gula darah & luka kaki",
            )}
            {feature(
              "/app/skrining?module=dengue",
              "e58271fe",
              "Demam Berdarah",
              "Fase kritis & tanda syok",
            )}
          </div>
        </section>
      </div>
    </>
  );
}

export function DashboardMobileView({ now, greeting, week, soapCard, feature }: { now: Date | null; greeting: string; week: React.JSX.Element; soapCard: React.JSX.Element; feature: (href: string, img: string, title: string, description: string) => React.JSX.Element }) {
  return (
    <>
      <div className="hc-mobile">
        <header className="hc-mobile-head">
          <div>
            <small>
              {now?.toLocaleDateString("id-ID", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </small>
          </div>
        </header>
        <section className="hc-mobile-hero">
          <div className="hc-hero-main">
            <div className="hc-mobile-hero-copy">
              <h1>{greeting}! 👋</h1>
              <p>
                Jaga kesehatanmu hari ini bersama<br />
                Bino, asisten kesehatan pribadimu.
              </p>
            </div>
          </div>
          <div className="hc-hero-footer">
            <Link href="/app/skrining">Mulai skrining →</Link>
            <div className="hc-hero-mascot-base" aria-hidden="true" />
          </div>
          <Image
            width={224}
            height={300}
            unoptimized
            src={asset("c578557c")}
            alt="Bino 3D melambaikan tangan"
            className="hc-mobile-mascot"
          />
        </section>
        {week}
        <Link href="/app/konsultasi" className="hc-mobile-consult">
          <span>▢</span>
          <span>
            <b>Konsultasi dengan Dokter</b>
            <small>Online kapan saja, di mana saja</small>
          </span>
          {chevron}
        </Link>
        {soapCard}
        <section className="hc-mobile-group">
          <header>
            <h2>Deteksi Dini</h2>
            <Link href="/app/deteksi-dini">Semua</Link>
          </header>
          <div>
            {feature(
              "/app/tes-penglihatan",
              "510eb3ce",
              "Tes Mata",
              "Ketajaman & buta warna",
            )}
            {feature(
              "/app/tes-pendengaran",
              "7a1adb45",
              "Tes Pendengaran",
              "Deteksi gangguan dengar",
            )}
          </div>
        </section>
        <section className="hc-mobile-group">
          <header>
            <h2>Wawancara</h2>
            <Link href="/app/skrining">Semua</Link>
          </header>
          <div>
            {feature(
              "/app/skrining?module=diabetes",
              "b17421e2",
              "Diabetes Melitus",
              "Gula darah & luka kaki",
            )}
            {feature(
              "/app/skrining?module=dengue",
              "e58271fe",
              "Demam Berdarah",
              "Fase kritis & tanda syok",
            )}
          </div>
        </section>
      </div>
    </>
  );
}
