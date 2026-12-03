'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import { DashboardShell, type NavItem } from '@/components/dashboard-shell';
import {
  LayoutDashboard, Users, Briefcase, BookOpen, FileSpreadsheet, CalendarCheck,
  Award, Megaphone, Settings,
} from 'lucide-react';

const NAV: NavItem[] = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/students', label: 'Students', icon: Users },
  { href: '/admin/teachers', label: 'Teachers', icon: Briefcase },
  { href: '/admin/classes', label: 'Classes & Subjects', icon: BookOpen },
  { href: '/admin/exams', label: 'Examinations', icon: FileSpreadsheet },
  { href: '/admin/attendance', label: 'Attendance Reports', icon: CalendarCheck },
  { href: '/admin/results', label: 'Results & Report Cards', icon: Award },
  { href: '/admin/announcements', label: 'Announcements', icon: Megaphone },
  { href: '/admin/settings', label: 'School Settings', icon: Settings },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { loading, role } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && role !== 'school_admin') {
      router.replace('/login');
    }
  }, [loading, role, router]);

  if (loading || role !== 'school_admin') {
    return <div className="min-h-screen bg-slate-50" />;
  }

  return <DashboardShell navItems={NAV} title="School Admin">{children}</DashboardShell>;
}
