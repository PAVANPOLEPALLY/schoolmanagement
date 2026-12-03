'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import { DashboardShell, type NavItem } from '@/components/dashboard-shell';
import {
  LayoutDashboard, CalendarCheck, Award, ClipboardList, Megaphone,
} from 'lucide-react';

const NAV: NavItem[] = [
  { href: '/parent', label: 'My Children', icon: LayoutDashboard },
  { href: '/parent/attendance', label: 'Attendance', icon: CalendarCheck },
  { href: '/parent/results', label: 'Results', icon: Award },
  { href: '/parent/homework', label: 'Homework', icon: ClipboardList },
  { href: '/parent/announcements', label: 'Announcements', icon: Megaphone },
];

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  const { loading, role } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && role !== 'parent') {
      router.replace('/login');
    }
  }, [loading, role, router]);

  if (loading || role !== 'parent') {
    return <div className="min-h-screen bg-slate-50" />;
  }

  return <DashboardShell navItems={NAV} title="Parent Portal">{children}</DashboardShell>;
}
