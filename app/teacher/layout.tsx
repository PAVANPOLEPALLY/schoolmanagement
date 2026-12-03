'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import { DashboardShell, type NavItem } from '@/components/dashboard-shell';
import {
  LayoutDashboard, CalendarCheck, FileSpreadsheet, BookOpen, ClipboardList,
} from 'lucide-react';

const NAV: NavItem[] = [
  { href: '/teacher', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/teacher/attendance', label: 'Mark Attendance', icon: CalendarCheck },
  { href: '/teacher/marks', label: 'Enter Marks', icon: FileSpreadsheet },
  { href: '/teacher/classes', label: 'My Classes', icon: BookOpen },
  { href: '/teacher/homework', label: 'Homework', icon: ClipboardList },
];

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const { loading, role } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && role !== 'teacher') {
      router.replace('/login');
    }
  }, [loading, role, router]);

  if (loading || role !== 'teacher') {
    return <div className="min-h-screen bg-slate-50" />;
  }

  return <DashboardShell navItems={NAV} title="Teacher">{children}</DashboardShell>;
}
