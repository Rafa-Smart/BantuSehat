'use client';

import Link from 'next/link';
import type { AdminCommentReport, AdminReport } from '@/composition/community';

function ReportPerson({ role, id, name, username, note }: { role: string; id?: string | null; name?: string | null; username?: string | null; note?: string }) {
  if (!id) return null;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-text-body">
      <span className="font-semibold text-navy-900">{role}:</span>
      <span>{name ?? 'Akun tidak ditemukan'}{username ? ` (@${username})` : ''}</span>
      {note && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-900">{note}</span>}
      <Link href={`/komunitas/anggota/${id}`} target="_blank" rel="noopener noreferrer" className="font-bold text-sky-700 underline">Lihat profil</Link>
    </p>
  );
}

interface AdminReportsTabProps {
  reports: AdminReport[];
  commentReports: AdminCommentReport[];
  reviewPostReport: (id: string, hide: boolean) => Promise<void>;
  reviewCommentReport: (id: string, hide: boolean) => Promise<void>;
}

export function AdminReportsTab({ reports, commentReports, reviewPostReport, reviewCommentReport }: AdminReportsTabProps) {
  return (
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[28px] bg-white p-4 sm:p-6">
          <h2 className="text-xl font-bold text-navy-900">
            Laporan posting <span className="text-sky-700">{reports.length}</span>
          </h2>
          <div className="mt-5 space-y-4">
            {reports.length === 0 && (
              <p className="text-sm text-text-muted">Belum ada laporan posting terbuka.</p>
            )}
            {reports.map((report) => (
              <article key={report.id} className="rounded-2xl border border-sky-100 p-4">
                <p className="text-sm font-semibold text-navy-900">{report.reason}</p>
                <ReportPerson role="Penulis" id={report.author_id} name={report.author_name} username={report.author_username} note={report.post_anonymous ? 'Anonim di publik' : undefined} />
                <ReportPerson role="Pelapor" id={report.reporter_id} name={report.reporter_name} username={report.reporter_username} />
                <p className="mt-2 whitespace-pre-wrap rounded-xl bg-sky-50 p-3 text-sm text-text-body">
                  {report.post_caption ?? 'Posting tidak tersedia'}
                </p>
                {report.post_image_url && (
                  <a
                    href={report.post_image_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-sm font-bold text-sky-700 underline"
                  >
                    Lihat foto posting
                  </a>
                )}
                <Link href={`/komunitas/${report.post_id}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-bold text-sky-700 underline">Lihat postingan</Link>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void reviewPostReport(report.id, true)}
                    className="rounded-full bg-rose-700 px-4 py-2 text-sm font-bold text-white"
                  >
                    Sembunyikan
                  </button>
                  <button
                    type="button"
                    onClick={() => void reviewPostReport(report.id, false)}
                    className="rounded-full border border-sky-200 px-4 py-2 text-sm font-bold text-navy-900"
                  >
                    Abaikan
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-[28px] bg-white p-4 sm:p-6">
          <h2 className="text-xl font-bold text-navy-900">
            Laporan komentar <span className="text-sky-700">{commentReports.length}</span>
          </h2>
          <div className="mt-5 space-y-4">
            {commentReports.length === 0 && (
              <p className="text-sm text-text-muted">Belum ada laporan komentar terbuka.</p>
            )}
            {commentReports.map((report) => (
              <article key={report.id} className="rounded-2xl border border-sky-100 p-4">
                <p className="text-sm font-semibold text-navy-900">{report.reason}</p>
                <p className="mt-2 whitespace-pre-wrap rounded-xl bg-sky-50 p-3 text-sm text-text-body">
                  {report.comment_body ?? 'Komentar tidak tersedia'}
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void reviewCommentReport(report.id, true)}
                    className="rounded-full bg-rose-700 px-4 py-2 text-sm font-bold text-white"
                  >
                    Sembunyikan komentar
                  </button>
                  <button
                    type="button"
                    onClick={() => void reviewCommentReport(report.id, false)}
                    className="rounded-full border border-sky-200 px-4 py-2 text-sm font-bold text-navy-900"
                  >
                    Abaikan
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
  );
}
