'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase } from '@/lib/supabase';
import { useMySchool } from '@/lib/hooks';
import type { Announcement, NotificationLog } from '@/lib/types';
import { toast } from 'sonner';

export default function AnnouncementsPage() {
  const { membership } = useMySchool();
  const [items, setItems] = useState<Announcement[]>([]);
  const [logs, setLogs] = useState<NotificationLog[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', audience: 'all' });

  const load = useCallback(async () => {
    if (!membership) return;
    const [{ data: a }, { data: l }] = await Promise.all([
      supabase.from('announcements').select('*').order('created_at', { ascending: false }),
      supabase.from('notification_logs').select('*').order('created_at', { ascending: false }).limit(20),
    ]);
    setItems((a ?? []) as Announcement[]);
    setLogs((l ?? []) as NotificationLog[]);
  }, [membership]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!membership) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('announcements').insert({
        school_id: membership.school_id,
        title: form.title,
        body: form.body || null,
        audience: form.audience,
      });
      if (error) { toast.error(error.message); return; }
      toast.success('Announcement posted');
      setOpen(false);
      setForm({ title: '', body: '', audience: 'all' });
      load();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a: Announcement) => {
    if (!confirm('Delete this announcement?')) return;
    const { error } = await supabase.from('announcements').delete().eq('id', a.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Deleted');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1.5" /> New announcement</Button>
      </div>

      <div className="rounded-lg border bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Audience</TableHead>
              <TableHead>Posted</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length ? items.map((a) => (
              <TableRow key={a.id}>
                <TableCell>
                  <div className="font-medium">{a.title}</div>
                  <div className="text-xs text-slate-500 line-clamp-1">{a.body}</div>
                </TableCell>
                <TableCell><Badge variant="outline" className="capitalize">{a.audience}</Badge></TableCell>
                <TableCell className="text-sm">{new Date(a.created_at).toLocaleDateString()}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(a)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={4} className="text-center py-10 text-slate-500">No announcements yet.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="rounded-lg border bg-white p-4">
        <div className="flex items-center gap-2 mb-3">
          <Bell className="h-4 w-4 text-blue-600" />
          <h2 className="font-semibold text-slate-900">Notification records</h2>
          <span className="text-xs text-slate-500">(SMS/WhatsApp integration comes in a later phase)</span>
        </div>
        <div className="space-y-2">
          {logs.length ? logs.map((l) => (
            <div key={l.id} className="flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm">
              <div>
                <div className="font-medium">{l.title || 'Notification'}</div>
                <div className="text-xs text-slate-500">{l.message}</div>
              </div>
              <div className="text-right shrink-0">
                <Badge variant="outline" className="uppercase text-xs">{l.channel}</Badge>
                <div className="text-xs text-slate-400 mt-1">{l.status}</div>
              </div>
            </div>
          )) : (
            <p className="text-sm text-slate-500">No notification records yet.</p>
          )}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New announcement</DialogTitle>
            <DialogDescription>Visible to the selected audience in their dashboards.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Message</Label>
              <Textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Audience</Label>
              <select className="w-full rounded-md border px-3 py-2 text-sm bg-white" value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                <option value="all">Everyone</option>
                <option value="teachers">Teachers</option>
                <option value="parents">Parents</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={busy || !form.title}>Post</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
