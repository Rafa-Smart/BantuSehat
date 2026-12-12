'use client';

import { AdminApplicationsTab } from './admin-applications-tab';
import { AdminAuditTab } from './admin-audit-tab';
import { AdminDoctorsTab } from './admin-doctors-tab';
import { AdminReportsTab } from './admin-reports-tab';
import { AdminSummary } from './admin-summary';
import { useAdminDashboard } from './use-admin-dashboard';

export function AdminDashboard() {
  const admin = useAdminDashboard();
  const { me, loading, message, activeTab, notes, setNotes } = admin;

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-16">
      <div className="rounded-[32px] bg-navy-900 p-8 text-white">
        <p className="text-sm font-semibold text-sky-200">Pengelolaan BantuSehat</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Dashboard admin</h1>
        <p className="mt-2 text-sm text-sky-100">
          Verifikasi dokter, kelola dokter aktif, moderasi laporan posting/komentar, dan pantau kuota Daily.
        </p>
      </div>

      {message && (
        <p role="status" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm text-navy-900">
          {message}
        </p>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-text-muted">
          Memeriksa otorisasi admin…
        </div>
      ) : me?.role !== 'admin' ? (
        <div className="rounded-2xl bg-white p-6 text-text-body">
          Akses hanya untuk admin BantuSehat yang ditetapkan pada server.
        </div>
      ) : (        <>
          <AdminSummary
            pendingCount={admin.pendingCount}
            doctors={admin.doctors}
            openReportCount={admin.openReportCount}
            usage={admin.usage}
            activeTab={activeTab}
            setActiveTab={admin.setActiveTab}
          />

          {activeTab === 'applications' && (
            <AdminApplicationsTab
              applications={admin.applications}
              filteredApps={admin.filteredApps}
              pendingCount={admin.pendingCount}
              appFilter={admin.appFilter}
              setAppFilter={admin.setAppFilter}
              notes={notes}
              setNotes={setNotes}
              reviewDoctor={admin.reviewDoctor}
            />
          )}

          {activeTab === 'doctors' && (
            <AdminDoctorsTab
              doctors={admin.doctors}
              doctorQuery={admin.doctorQuery}
              setDoctorQuery={admin.setDoctorQuery}
              notes={notes}
              setNotes={setNotes}
              toggleDoctorSuspension={admin.toggleDoctorSuspension}
            />
          )}

          {activeTab === 'reports' && (
            <AdminReportsTab
              reports={admin.reports}
              commentReports={admin.commentReports}
              reviewPostReport={admin.reviewPostReport}
              reviewCommentReport={admin.reviewCommentReport}
            />
          )}

          {activeTab === 'audit' && <AdminAuditTab usage={admin.usage} auditLogs={admin.auditLogs} />}
        </>
      )}
    </div>
  );
}
