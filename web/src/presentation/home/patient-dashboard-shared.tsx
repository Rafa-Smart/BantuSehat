import type { SoapHistorySummary } from "@/domain/entities/soap";

export type Agenda = {
  id: string;
  time: string;
  title: string;
  kind: "obat" | "dokter";
  href: string;
  done: boolean;
  reminderId?: string;
  reminderType?: "medication" | "wound_care";
  /** Hanya hari ini yang bisa dicatat dari beranda. */
  actionable?: boolean;
};

export const asset = (id: string) => `/dashboard-clone/${id}.webp`;

export const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export const fullDay = new Intl.DateTimeFormat("id-ID", { weekday: "long" });

export const fullDate = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export const shortDate = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
});

export const chevron = <span aria-hidden="true">›</span>;

export const nav: [string, string][] = [
  ["Dashboard", "/app"],
  ["Skrining Kesehatan", "/app/skrining"],
  ["Konsultasi Online", "/app/konsultasi"],
  ["Obat & Pengingat", "/app/pengingat"],
  ["Riwayat Kesehatan", "/app/catatan"],
  ["Jadwal", "/app/pengingat"],
  ["Komunitas", "/komunitas"],
  ["Pengaturan", "/app/pengaturan"],
  ["Bantuan", "/app/chat"],
];

export function weekDates(now: Date) {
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

export function soapHref(soap: SoapHistorySummary | null) {
  return soap
    ? `/app/catatan?record_id=${encodeURIComponent(soap.recordId)}`
    : "/app/catatan";
}

export function displayDate(value?: string | null) {
  if (!value) return "Belum ada";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Belum ada" : shortDate.format(date);
}

/** Tanggal dan jam konsultasi, mis. "25 Des, 14.30"; sama dengan teks di beranda Android. */
export function visitLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Belum ada";
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  return `${shortDate.format(date)}, ${time}`;
}
