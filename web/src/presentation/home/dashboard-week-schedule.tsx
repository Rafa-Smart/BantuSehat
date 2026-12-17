import Link from 'next/link';
import type { Dispatch, SetStateAction } from 'react';
import { localDateISO } from '@/domain/entities/reminder';
import { LoadingSkeleton } from '../components/loading-skeleton';
import { MarkDoseButton } from '../reminders/mark-dose-button';
import { chevron, dayNames, fullDate, fullDay, shortDate, type Agenda } from './patient-dashboard-shared';

interface DashboardWeekScheduleProps {
  dates: Date[];
  selected: number | null;
  setSelected: Dispatch<SetStateAction<number | null>>;
  setWeekOpen: Dispatch<SetStateAction<boolean>>;
  weekAgenda: Agenda[][];
  loading: boolean;
  weekOpen: boolean;
  selectedDate?: Date;
  now: Date | null;
  dayAgenda: Agenda[];
}

export function DashboardWeekSchedule({
  dates, selected, setSelected, setWeekOpen, weekAgenda, loading, weekOpen, selectedDate, now, dayAgenda,
}: DashboardWeekScheduleProps) {
  const rangeStart = dates.at(0);
  const rangeEnd = dates.at(-1);
  const pendingCount = dayAgenda.filter((item) => item.kind === 'obat' && !item.done).length;
  const isToday = selectedDate && now && localDateISO(selectedDate) === localDateISO(now);
  const dayLabel = isToday ? 'Hari ini' : selectedDate ? fullDay.format(selectedDate) : 'Agenda';

  return (
    <section className="hc-week hc-card" aria-label="Jadwal minggu ini">
      <div className="hc-week-head">
        <h2>Jadwal Minggu Ini</h2>
        <time>
          {rangeStart && rangeEnd ? `${shortDate.format(rangeStart)} – ${fullDate.format(rangeEnd)}` : null}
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
            <i className={weekAgenda[i]?.length ? 'has-agenda' : ''} />
          </button>
        ))}
      </div>
      <div className="hc-agenda-wrap">
        <button
          type="button"
          className="hc-week-toggle"
          aria-expanded={weekOpen}
          aria-controls="hc-agenda-panel"
          onClick={() => setWeekOpen((open) => !open)}
        >
          {dayLabel} · {loading && dayAgenda.length === 0 ? <LoadingSkeleton variant="inline" label="Memuat agenda" /> : `${dayAgenda.length} agenda`}
          {pendingCount > 0 && <em className="hc-pending">{pendingCount} belum dicatat</em>}
          <span aria-hidden="true">{weekOpen ? '⌃' : '⌄'}</span>
        </button>
        <div id="hc-agenda-panel" role="region" aria-label="Agenda hari terpilih" hidden={!weekOpen} className="hc-agenda">
          <div className="hc-agenda-title">
            <b>{selectedDate ? fullDay.format(selectedDate) : 'Agenda'}</b>
            <span>{dayAgenda.length} agenda</span>
          </div>
          {dayAgenda.length > 0 ? (
            dayAgenda.map((item) => <DashboardAgendaItem key={item.id} item={item} />)
          ) : loading ? (
            <LoadingSkeleton variant="list" count={1} label="Memuat jadwal hari terpilih" />
          ) : (
            <p className="hc-empty">Belum ada jadwal pada hari ini.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function DashboardAgendaItem({ item }: { item: Agenda }) {
  if (item.kind === 'obat' && !item.done && item.actionable && item.reminderId && item.reminderType) {
    return (
      <div className="hc-agenda-row">
        <time>{item.time}</time>
        <span>
          <b>{item.title}</b>
          <small>Belum dicatat</small>
        </span>
        <MarkDoseButton reminder={{ id: item.reminderId, title: item.title, type: item.reminderType }} time={item.time} />
      </div>
    );
  }

  const note = item.kind === 'obat'
    ? item.done ? 'Sudah dicatat' : 'Buka pengingat untuk mencatat'
    : 'Via aplikasi';

  return (
    <Link href={item.href} className="hc-agenda-row">
      <time>{item.time}</time>
      <span>
        <b>{item.title}</b>
        <small>{note}</small>
      </span>
      <span aria-hidden="true">{item.done ? '✓' : chevron}</span>
    </Link>
  );
}
