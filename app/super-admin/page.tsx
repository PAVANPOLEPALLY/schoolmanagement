'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  School, Users, GraduationCap, BadgeCheck, Clock, Ban, CheckCircle2, XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { DashboardShell, type NavItem } from '@/components/dashboard-shell';
import { supabase, type School } from '@/lib/supabase';
import { toast } from 'sonner';
import { LayoutDashboard, School as SchoolIcon, Settings } from 'lucide-react';

const NAV: NavItem[] = [
  { href: '/super-admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/super-admin/schools', label: 'Schools', icon: SchoolIcon },
  { href: '/super-admin/settings', label: 'Settings', icon: Settings },
];

interface Stats {
  total: number;
  active: number;
  pending: number;
  students: number;
  teachers: number;
  plans: Record<string, number>;
}

export default function SuperAdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<School | null>(null);
  const [rejecting, setRejecting] = useState<School | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: schoolsData }, { count: studentCount }, { count: teacherCount }] =
      await Promise.all([
        supabase.from('schools').select('*').order('created_at', { ascending: false }),
        supabase.from('students').select('id', { count: 'exact', head: true }),
        supabase.from('teachers').select('id', { count: 'exact', head: true }),
      ]);
    const list = (schoolsData ?? []) as School[];
    setSchools(list.filter((s) => s.email !== 'platform@sms.demo'));
    setStats({
      total: list.filter((s) => s.email !== 'platform@sms.demo').length,
      active: list.filter((s) => s.status === 'active').length,
      pending: list.filter((s) => s.status === 'pending').length,
      students: studentCount ?? 0,
      teachers: teacherCount ?? 0,
      plans: list.reduce((acc, s) => {
        if (s.email === 'platform@sms.demo') return acc;
        acc[s.plan] = (acc[s.plan] ?? 0) + 1;
        return acc;
      }, {} as Record<string, number>),
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (school: School, status: 'active' | 'suspended' | 'rejected', reason?: string) => {
    const { error } = await supabase.from('schools').update({ status, rejection_reason: reason ?? null }).eq('id', school.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`School ${status}`);
    setSelected(null);
    setRejecting(null);
    load();
  };

  return (
    <DashboardShell navItems={NAV} title="Platform Owner">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Platform overview</h1>
          <p className="text-sm text-slate-500 mt-1">All schools across your platform.</p>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => <div key={i} className="h-28 rounded-lg bg-slate-100 animate-pulse" />)}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Total schools</CardTitle>
                <School className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats?.total ?? 0}</div>
                <p className="text-xs text-slate-500 mt-1">{stats?.active ?? 0} active · {stats?.pending ?? 0} pending</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Total students</CardTitle>
                <GraduationCap className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats?.students ?? 0}</div>
                <p className="text-xs text-slate-500 mt-1">Across all schools</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Total teachers</CardTitle>
                <Users className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats?.teachers ?? 0}</div>
                <p className="text-xs text-slate-500 mt-1">Across all schools</p>
              </CardContent>
            </Card>
            <Card className="sm:col-span-2 lg:col-span-3">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4 text-blue-600" /> Subscription plans
                </CardTitle>
              </CardHeader>
              <CardContent className="flex gap-6 text-sm">
                {['basic', 'standard', 'premium'].map((p) => (
                  <div key={p} className="flex items-center gap-2">
                    <Badge variant={p === 'premium' ? 'default' : 'secondary'} className="capitalize">{p}</Badge>
                    <span className="font-semibold">{stats?.plans?.[p] ?? 0} schools</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        <div className="rounded-lg border bg-white">
          <div className="px-4 py-3 border-b">
            <h2 className="font-semibold text-slate-900">School registrations</h2>
            <p className="text-xs text-slate-500">Approve, reject, activate or suspend schools.</p>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Board</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {schools.map((s) => (
                <TableRow key={s.id} className="cursor-pointer" onClick={() => setSelected(s)}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell>{[s.city, s.state].filter(Boolean).join(', ')}</TableCell>
                  <TableCell>{s.board}</TableCell>
                  <TableCell><Badge variant="outline" className="capitalize">{s.plan}</Badge></TableCell>
                  <TableCell>
                    <Badge
                      className={
                        s.status === 'active' ? 'bg-green-100 text-green-800 hover:bg-green-100' :
                        s.status === 'pending' ? 'bg-amber-100 text-amber-800 hover:bg-amber-100' :
                        'bg-red-100 text-red-800 hover:bg-red-100'
                      }
                    >
                      {s.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-1.5">
                      {s.status === 'pending' && (
                        <>
                          <Button size="sm" variant="outline" className="h-8 text-green-700 border-green-300 hover:bg-green-50" onClick={() => setStatus(s, 'active')}>
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve
                          </Button>
                          <Button size="sm" variant="outline" className="h-8 text-red-700 border-red-300 hover:bg-red-50" onClick={() => { setRejecting(s); }}>
                            <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                          </Button>
                        </>
                      )}
                      {s.status === 'active' && (
                        <Button size="sm" variant="outline" className="h-8" onClick={() => setStatus(s, 'suspended')}>
                          <Ban className="h-3.5 w-3.5 mr-1" /> Suspend
                        </Button>
                      )}
                      {(s.status === 'suspended' || s.status === 'rejected') && (
                        <Button size="sm" variant="outline" className="h-8" onClick={() => setStatus(s, 'active')}>
                          Activate
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!schools.length && !loading && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-slate-500 py-10">
                    No schools yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog open={!!selected} onOpenChange={(v) => !v && setSelected(null)}>
        <DialogContent>
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.name}</DialogTitle>
                <DialogDescription>Registration details</DialogDescription>
              </DialogHeader>
              <dl className="text-sm space-y-1.5">
                {[
                  ['Email', selected.email],
                  ['Phone', selected.phone],
                  ['Address', selected.address],
                  ['Board', selected.board],
                  ['Classes offered', selected.classes_offered],
                  ['Principal', selected.principal_name],
                  ['Invite code', selected.invite_code],
                ].map(([k, v]) => v ? (
                  <div key={k as string} className="flex justify-between gap-4">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="font-medium text-right">{v}</dd>
                  </div>
                ) : null)}
              </dl>
              <div className="flex gap-2 justify-end pt-2">
                {selected.status === 'pending' && (
                  <Button onClick={() => setStatus(selected, 'active')}>Approve school</Button>
                )}
                {selected.status === 'active' && (
                  <Button variant="destructive" onClick={() => setStatus(selected, 'suspended')}>Suspend school</Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejecting} onOpenChange={(v) => !v && setRejecting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject registration</DialogTitle>
            <DialogDescription>{rejecting?.name} — add a reason for the rejection.</DialogDescription>
          </DialogHeader>
          <textarea
            className="w-full rounded-md border p-2 text-sm min-h-24"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason (optional)"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => rejecting && setStatus(rejecting, 'rejected', rejectReason)}>
              Reject
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}
