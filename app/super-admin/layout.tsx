'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import { DashboardShell, type NavItem } from '@/components/dashboard-shell';
import { LayoutDashboard, School as SchoolIcon, Settings } from 'lucide-react';

const NAV: NavItem[] = [
  { href: '/super-admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/super-admin/schools', label: 'Schools', icon: SchoolIcon },
  { href: '/super-admin/settings', label: 'Settings', icon: Settings },
];

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const { loading, role } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && role !== 'super_admin') {
      router.replace('/login');
    }
  }, [loading, role, router]);

  if (loading || role !== 'super_admin') {
    return <div className="min-h-screen bg-slate-50" />;
  }

  return <DashboardShell navItems={NAV} title="Platform Owner">{children}</DashboardShell>;
}
