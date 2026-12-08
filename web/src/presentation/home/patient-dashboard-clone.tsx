"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { HomeDashboardRepositoryImpl } from "@/data/home/home-dashboard-repository-impl";
import {
  loadSoapHistorySummaries,
  loadSoapHistoryRecord,
} from "@/data/soap/soap-history-client";
import { parseSoapPreviewResponse } from "@/data/soap/soap-mappers";
import { ScreeningRepositoryImpl } from "@/data/screening/screening-repository-impl";
import {
  readPatientReminders,
  readAdherenceLogs,
} from "@/data/reminders/local-reminder-store";
import {
  communityRequest,
  type Appointment,
} from "@/data/community/community-api";
import { localDateISO, type PatientReminder } from "@/domain/entities/reminder";
import type { SoapHistorySummary, SoapRecord } from "@/domain/entities/soap";
import type { DashboardSummary } from "@/domain/entities/home-dashboard";
import { HomeDashboard } from "./home-dashboard";
import { UiGlyph, type GlyphName } from "../components/ui-glyph";
import { SosCountdownModal } from "../sos/sos-countdown-modal";
import "./patient-dashboard-clone.css";

type Agenda = {
  id: string;
  time: string;
  title: string;
  kind: "obat" | "dokter";
  href: string;
  done: boolean;
};
const asset = (id: string) => `/dashboard-clone/${id}.webp`;
const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const fullDay = new Intl.DateTimeFormat("id-ID", { weekday: "long" });
const fullDate = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const shortDate = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
});
const chevron = <span aria-hidden="true">›</span>;
const navGlyphs: Record<string, GlyphName> = {
  Dashboard: "health",
  "Skrining Kesehatan": "heart",
  "Konsultasi Online": "phone",
  "Obat & Pengingat": "medicine",
  "Riwayat Kesehatan": "document",
  Jadwal: "calendar",
  Komunitas: "user",
  Pengaturan: "settings",
  Bantuan: "info",
};
const nav: [string, string, string][] = [
  ["⌂", "Dashboard", "/app"],
  ["♡", "Skrining Kesehatan", "/app/skrining"],
  ["▢", "Konsultasi Online", "/app/konsultasi"],
  ["◇", "Obat & Pengingat", "/app/pengingat"],
  ["▤", "Riwayat Kesehatan", "/app/catatan"],
  ["▦", "Jadwal", "/app/pengingat"],
  ["♧", "Komunitas", "/komunitas"],
  ["⚙", "Pengaturan", "/app/pengaturan"],
  ["?", "Bantuan", "/app/chat"],
];
function weekDates(now: Date) {
  const first = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - ((now.getDay() + 6) % 7),
  );
  return Array.from(
    { length: 7 },
    (_, index) =>
      new Date(first.getFullYear(), first.getMonth(), first.getDate() + index),
  );
}
function soapHref(soap: SoapHistorySummary | null) {
  return soap
    ? `/app/catatan?record_id=${encodeURIComponent(soap.recordId)}`
    : "/app/catatan";
}
function displayDate(value?: string | null) {
  if (!value) return "Belum ada";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Belum ada" : shortDate.format(date);
}

export function PatientDashboardClone({
  initialSummary,
}: {
  initialSummary: DashboardSummary;
}) {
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
  const [sosOpen, setSosOpen] = useState(false);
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
  const agenda = (date: Date): Agenda[] => {
    const iso = localDateISO(date);
    const logs = readAdherenceLogs();
    const doses: Agenda[] = reminders
      .filter(
        (r) =>
          r.enabled &&
          !r.deletedAtIso &&
          r.startDate <= iso &&
          (!r.endDate || r.endDate >= iso),
      )
      .flatMap((r) =>
        r.times.map((time) => ({
          id: `${r.id}-${time}`,
          time,
          title: r.title,
          kind: "obat" as const,
          href: "/app/pengingat",
          done: logs.some(
            (l) =>
              l.reminderId === r.id &&
              l.actionDateIso === iso &&
              l.scheduledTime === time &&
              l.status === "taken",
          ),
        })),
      );
    const visits: Agenda[] = appointments
      .filter(
        (a) =>
          a.status === "confirmed" &&
          a.doctor_slots?.starts_at &&
          localDateISO(new Date(a.doctor_slots.starts_at)) === iso,
      )
      .map((a) => ({
        id: a.id,
        time: new Date(a.doctor_slots!.starts_at).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        title: a.doctor_name
          ? `Konsultasi ${a.doctor_name}`
          : "Konsultasi Online",
        kind: "dokter",
        href: "/app/konsultasi",
        done: false,
      }));
    return [...doses, ...visits].sort((a, b) => a.time.localeCompare(b.time));
  };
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
    ...nav.map(([, label, href]) => ({ label, href })),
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
  const week = (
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
  );
  const soapCard = (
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
  );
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
      <aside className="hc-sidebar">
        <div className="hc-brand">
          <span>✚</span>
          <b>
            Bantu<i>Sehat</i>
          </b>
        </div>
        <nav>
          {nav.map(([, label, href], i) => (
            <Link href={href} key={label} className={i === 0 ? "active" : ""}>
              <span>
                <UiGlyph name={navGlyphs[label] ?? "info"} size={25} />
              </span>
              {label}
            </Link>
          ))}
        </nav>
        <div className="hc-help">
          <Image
            width={400}
            height={400}
            unoptimized
            src={asset("bce57c5a")}
            alt="Bino"
          />
          <b>Butuh bantuan?</b>
          <p>Tanya Bino kapan saja.</p>
          <Link href="/app/chat">Chat dengan Bino →</Link>
        </div>
      </aside>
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
          <div className="hc-desktop-grid">
            <section className="hc-welcome">
              <Image
                width={400}
                height={400}
                unoptimized
                src={asset("67925a58")}
                alt="Bino melambaikan tangan"
              />
              <div>
                <h1>{greeting}! 👋</h1>
                <p>
                  Jaga kesehatanmu hari ini bersama
                  <br />
                  Bino, asisten kesehatan pribadimu.
                </p>
                <Link href="/app/skrining">Mulai skrining sekarang →</Link>
              </div>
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
                width={400}
                height={400}
                unoptimized
                src={asset("12e6fa55")}
                alt="Bino berjas dokter"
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
        </div>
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
              <h1>{greeting}</h1>
            </div>
            <button type="button" onClick={() => setSosOpen(true)}>
              SOS 119
            </button>
          </header>
          <section className="hc-mobile-hero">
            <p>
              Cek kesehatanmu
              <br />
              hari ini
            </p>
            <Link href="/app/skrining">Mulai skrining</Link>
            <Image
              width={400}
              height={400}
              unoptimized
              src={asset("c578557c")}
              alt="Bino"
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
          <nav className="hc-mobile-tab">
            <Link href="/app">
              ⌂<small>Beranda</small>
            </Link>
            <Link href="/app/skrining">
              ♡<small>Skrining</small>
            </Link>
            <Link href="/app/chat" className="bino">
              <Image
                width={400}
                height={400}
                unoptimized
                src={asset("3ce15641")}
                alt="Chat dengan Bino"
              />
            </Link>
            <Link href="/app/konsultasi">
              ▢<small>Konsultasi</small>
            </Link>
            <Link href="/app/catatan">
              ▤<small>Riwayat</small>
            </Link>
          </nav>
        </div>
        <details className="hc-more">
          <summary>Fitur BantuSehat lainnya</summary>
          <HomeDashboard initialSummary={initialSummary} />
        </details>
      </main>
      <SosCountdownModal
        open={sosOpen}
        triggerSource="manual_sos"
        onClose={() => setSosOpen(false)}
      />
    </div>
  );
}
