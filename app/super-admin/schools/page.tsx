'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, CheckCircle2, XCircle, Ban, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { supabase, type School } from '@/lib/supabase';
import { toast } from 'sonner';

export default function SuperAdminSchoolsPage() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<School | null>(null);
  const [rejecting, setRejecting] = useState<School | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('schools').select('*')
      .neq('email', 'platform@sms.demo')
      .order('created_at', { ascending: false });
    setSchools((data ?? []) as School[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => schools.filter((s) => {
    const q = search.trim().toLowerCase();
    const matchesQ = !q || s.name.toLowerCase().includes(q) || (s.email ?? '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchesQ && matchesStatus;
  }), [schools, search, statusFilter]);

  const setStatus = async (school: School, status: 'active' | 'suspended' | 'rejected', reason?: string) => {
    const { error } = await supabase
      .from('schools')
      .update({ status, rejection_reason: reason ?? null })
      .eq('id', school.id);
    if (error) { toast.error(error.message); return; }
    toast.success(`School ${status}`);
    setSelected(null);
    setRejecting(null);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Schools</h1>
          <p className="text-sm text-slate-500 mt-1">Manage every school on the platform.</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search name or email…"
              className="pl-8 w-56"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="rounded-lg border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>School</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-slate-500">Loading…</TableCell>
              </TableRow>
            ) : filtered.map((s) => (
              <TableRow key={s.id} className="cursor-pointer" onClick={() => setSelected(s)}>
                <TableCell>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-xs text-slate-500">{s.email}</div>
                </TableCell>
                <TableCell>{[s.city, s.state].filter(Boolean).join(', ')}</TableCell>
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
                        <Button size="sm" variant="outline" className="h-8 text-red-700 border-red-300 hover:bg-red-50" onClick={() => setRejecting(s)}>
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
                        <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Activate
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!loading && !filtered.length && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-slate-500 py-10">No schools match your filters.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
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
                  ['Rejection reason', selected.rejection_reason],
                ].map(([k, v]) => v ? (
                  <div key={k as string} className="flex justify-between gap-4">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="font-medium text-right">{v}</dd>
                  </div>
                ) : null)}
              </dl>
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
    </div>
  );
}
