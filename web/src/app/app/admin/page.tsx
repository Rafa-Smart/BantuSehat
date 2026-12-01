import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { AdminDashboard } from '@/presentation/community/admin-dashboard';

export const metadata: Metadata = { title: 'Dashboard Admin — BantuSehat' };
export default function AdminPage() { return <AppShell currentPath="/app/admin" title="Admin"><AdminDashboard /></AppShell>; }
