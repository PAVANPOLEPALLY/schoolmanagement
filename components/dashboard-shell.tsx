'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { GraduationCap, LogOut, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/auth-provider';

export interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function DashboardShell({
  navItems,
  title,
  children,
}: {
  navItems: NavItem[];
  title: string;
  children: ReactNode;
}) {
  const { user, signOut, membership } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // close mobile nav on navigation
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center gap-2 px-4 py-5 border-b border-slate-800">
        <GraduationCap className="h-6 w-6 text-blue-400" />
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">SchoolStack</div>
          <div className="text-xs text-slate-400 truncate">{title}</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-1">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
              pathname === item.href
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-slate-800 p-3">
        <div className="mb-2 px-3 text-xs text-slate-400 truncate">
          {user?.email ?? ''}
          {membership ? ` · ${membership.full_name}` : ''}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-slate-300 hover:bg-slate-800 hover:text-white"
          onClick={() => signOut()}
        >
          <LogOut className="h-4 w-4 mr-2" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-60 shrink-0 md:block fixed inset-y-0 left-0 z-30">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64">{sidebar}</aside>
        </div>
      )}
      <div className="flex-1 md:pl-60 min-w-0">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-white/95 backdrop-blur px-4 py-3 md:px-6">
          <button
            className="md:hidden p-1 rounded hover:bg-slate-100"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="text-sm font-medium text-slate-600">{title}</div>
          <div className="ml-auto">
            <Button variant="outline" size="sm" onClick={() => router.push('/')}>
              View site
            </Button>
          </div>
        </header>
        <main className="p-4 md:p-6 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
