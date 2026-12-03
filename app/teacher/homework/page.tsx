'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase } from '@/lib/supabase';
import type { ClassRow, Homework, Subject, TeacherAssignment } from '@/lib/types';
import { toast } from 'sonner';

export default function TeacherHomeworkPage() {
  const [items, setItems] = useState<(Homework & { classes?: any; subjects?: any })[]>([]);
  const [assignments, setAssignments] = useState<(TeacherAssignment & { classes?: any; subjects?: any })[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ class_id: '', subject_id: '', title: '', description: '', due_date: '' });

  const load = useCallback(async () => {
    const [{ data: hw }, { data: ta }, { data: cl }, { data: su }] = await Promise.all([
      supabase.from('homework').select('*, classes(name, grade_level), subjects(name)').order('created_at', { ascending: false }),
      supabase.from('teacher_assignments').select('*, classes(name, grade_level), subjects(name, code)'),
      supabase.from('classes').select('*').order('grade_level'),
      supabase.from('subjects').select('*').order('name'),
    ]);
    setItems((hw ?? []) as any);
    setAssignments((ta ?? []) as any);
    setClasses((cl ?? []) as ClassRow[]);
    setSubjects((su ?? []) as Subject[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  const myClassIds = [...new Set(assignments.map((a) => a.class_id))];
  const mySubjectIds = [...new Set(assignments.filter((a) => a.subject_id).map((a) => a.subject_id))];

  const save = async () => {
    setBusy(true);
    try {
      const assignment = assignments.find((a) => a.class_id === form.class_id);
      const { error } = await supabase.from('homework').insert({
        class_id: form.class_id,
        subject_id: form.subject_id || null,
        title: form.title,
        description: form.description || null,
        due_date: form.due_date || null,
        teacher_id: assignment?.teacher_id ?? null,
        school_id: assignment?.school_id,
      });
      if (error) { toast.error(error.message); return; }
      toast.success('Homework posted');
      setOpen(false);
      setForm({ class_id: '', subject_id: '', title: '', description: '', due_date: '' });
      load();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (h: Homework) => {
    if (!confirm('Delete this homework?')) return;
    const { error } = await supabase.from('homework').delete().eq('id', h.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Deleted');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)} disabled={!myClassIds.length}>
          <Plus className="h-4 w-4 mr-1.5" /> Post homework
        </Button>
      </div>

      <div className="rounded-lg border bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Due date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length ? items.map((h) => (
              <TableRow key={h.id}>
                <TableCell>
                  <div className="font-medium">{h.title}</div>
                  <div className="text-xs text-slate-500 line-clamp-1">{h.description}</div>
                </TableCell>
                <TableCell>{h.classes?.name ?? '—'}</TableCell>
                <TableCell>{h.subjects?.name ?? '—'}</TableCell>
                <TableCell>{h.due_date ?? '—'}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(h)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={5} className="text-center py-10 text-slate-500">No homework posted yet.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Post homework</DialogTitle>
            <DialogDescription>Visible to students and parents of the selected class.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label>Class (assigned to you)</Label>
              <select className="w-full rounded-md border px-3 py-2 text-sm bg-white" value={form.class_id}
                onChange={(e) => setForm({ ...form, class_id: e.target.value, subject_id: '' })}>
                <option value="">Select class…</option>
                {classes.filter((c) => myClassIds.includes(c.id)).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Subject (assigned to you)</Label>
              <select className="w-full rounded-md border px-3 py-2 text-sm bg-white" value={form.subject_id}
                onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
                <option value="">No specific subject</option>
                {subjects.filter((s) => s.class_id === form.class_id && mySubjectIds.includes(s.id)).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Instructions</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Due date</Label>
              <Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={busy || !form.class_id || !form.title}>Post</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
