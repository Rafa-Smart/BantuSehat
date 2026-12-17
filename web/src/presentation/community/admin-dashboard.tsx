'use client';

import { LoadingSkeleton } from '../components/loading-skeleton';
import { WorkspacePageHeader } from '../workspace/workspace-page-header';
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
    <div className="w-full space-y-6">
      <WorkspacePageHeader
        title="Dashboard admin"
        description="Verifikasi dokter, moderasi laporan komunitas, dan pantau pemakaian kuota video."
      />

      {message && (
        <p role="status" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm text-navy-900">
          {message}
        </p>
      )}

      {loading ? (
        <LoadingSkeleton variant="page" label="Memeriksa otorisasi admin" />
      ) : me?.role !== 'admin' ? (
        <div className="rounded-2xl bg-white p-6 text-text-body">
          Akses hanya untuk admin BantuSehat yang ditetapkan pada server.
        </div>
      ) : (
        <>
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
