'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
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
import { useMySchool } from '@/lib/hooks';
import type { Teacher, TeacherAssignment, ClassRow, Subject } from '@/lib/types';
import { toast } from 'sonner';

export default function TeachersPage() {
  const { membership } = useMySchool();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [assignments, setAssignments] = useState<TeacherAssignment[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ full_name: '', employee_code: '', phone: '', qualification: '' });
  const [assignForm, setAssignForm] = useState({ teacher_id: '', class_id: '', subject_id: '', is_class_teacher: false });

  const load = useCallback(async () => {
    if (!membership) return;
    setLoading(true);
    const [{ data: t }, { data: ta }, { data: cl }, { data: su }] = await Promise.all([
      supabase.from('teachers').select('*').order('employee_code'),
      supabase.from('teacher_assignments').select('*'),
      supabase.from('classes').select('*').order('grade_level'),
      supabase.from('subjects').select('*').order('name'),
    ]);
    setTeachers((t ?? []) as Teacher[]);
    setAssignments((ta ?? []) as TeacherAssignment[]);
    setClasses((cl ?? []) as ClassRow[]);
    setSubjects((su ?? []) as Subject[]);
    setLoading(false);
  }, [membership]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!membership) return;
    setBusy(true);
    try {
      const payload = { ...form, school_id: membership.school_id };
      if (editing) {
        const { error } = await supabase.from('teachers').update(payload).eq('id', editing.id);
        if (error) { toast.error(error.message); return; }
        toast.success('Teacher updated');
      } else {
        const { error } = await supabase.from('teachers').insert(payload);
        if (error) { toast.error(error.message); return; }
        toast.success('Teacher added');
      }
      setDialogOpen(false);
      load();
    } finally {
      setBusy(false);
    }
  };

  const saveAssignment = async () => {
    if (!membership || !assignForm.teacher_id || !assignForm.class_id) {
      toast.error('Pick a teacher and a class.');
      return;
    }
    const { error } = await supabase.from('teacher_assignments').insert({
      school_id: membership.school_id,
      teacher_id: assignForm.teacher_id,
      class_id: assignForm.class_id,
      subject_id: assignForm.subject_id || null,
      is_class_teacher: assignForm.is_class_teacher,
    });
    if (error) { toast.error(error.message); return; }
    toast.success('Assignment created');
    setAssignOpen(false);
    load();
  };

  const remove = async (t: Teacher) => {
    if (!confirm(`Delete ${t.full_name}?`)) return;
    const { error } = await supabase.from('teachers').delete().eq('id', t.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Teacher deleted');
    load();
  };

  const removeAssignment = async (a: TeacherAssignment) => {
    const { error } = await supabase.from('teacher_assignments').delete().eq('id', a.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Assignment removed');
    load();
  };

  const classById = new Map(classes.map((c) => [c.id, c.name]));
  const subjectById = new Map(subjects.map((s) => [s.id, s.name]));
  const teacherById = new Map(teachers.map((t) => [t.id, t.full_name]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() => { setAssignForm({ teacher_id: '', class_id: '', subject_id: '', is_class_teacher: false }); setAssignOpen(true); }}
        >
          Assign class/subject
        </Button>
        <Button onClick={() => { setEditing(null); setForm({ full_name: '', employee_code: '', phone: '', qualification: '' }); setDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-1.5" /> Add teacher
        </Button>
      </div>

      <div className="rounded-lg border bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Qualification</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-slate-500">Loading…</TableCell></TableRow>
            ) : teachers.length ? teachers.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-mono text-xs">{t.employee_code}</TableCell>
                <TableCell className="font-medium">{t.full_name}</TableCell>
                <TableCell>{t.phone ?? '—'}</TableCell>
                <TableCell>{t.qualification ?? '—'}</TableCell>
                <TableCell>
                  <Badge className={t.is_active ? 'bg-green-100 text-green-800 hover:bg-green-100' : 'bg-slate-200 text-slate-700 hover:bg-slate-200'}>
                    {t.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={() => { setEditing(t); setForm({ full_name: t.full_name, employee_code: t.employee_code, phone: t.phone ?? '', qualification: t.qualification ?? '' }); setDialogOpen(true); }}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(t)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={6} className="text-center py-10 text-slate-500">No teachers yet.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="rounded-lg border bg-white overflow-x-auto">
        <div className="px-4 py-3 border-b">
          <h2 className="font-semibold text-slate-900">Class & subject assignments</h2>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Teacher</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Class teacher</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assignments.length ? assignments.map((a) => (
              <TableRow key={a.id}>
                <TableCell>{teacherById.get(a.teacher_id) ?? '—'}</TableCell>
                <TableCell>{classById.get(a.class_id) ?? '—'}</TableCell>
                <TableCell>{a.subject_id ? subjectById.get(a.subject_id) ?? '—' : 'All subjects'}</TableCell>
                <TableCell>{a.is_class_teacher ? <Badge>Yes</Badge> : '—'}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost" className="text-red-600" onClick={() => removeAssignment(a)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={5} className="text-center py-8 text-slate-500">No assignments yet.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit teacher' : 'Add teacher'}</DialogTitle>
            <DialogDescription>Staff record. The teacher will sign up with their invite code to get dashboard access.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Full name</Label>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Employee code</Label>
              <Input value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Qualification</Label>
              <Input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={busy || !form.full_name}>{editing ? 'Save' : 'Add teacher'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign teacher</DialogTitle>
            <DialogDescription>Link a teacher to a class and optionally a subject, or mark them class teacher.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label>Teacher</Label>
              <select
                className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                value={assignForm.teacher_id}
                onChange={(e) => setAssignForm({ ...assignForm, teacher_id: e.target.value })}
              >
                <option value="">Select teacher…</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Class</Label>
              <select
                className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                value={assignForm.class_id}
                onChange={(e) => setAssignForm({ ...assignForm, class_id: e.target.value })}
              >
                <option value="">Select class…</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Subject (optional — leave empty for all subjects)</Label>
              <select
                className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                value={assignForm.subject_id}
                onChange={(e) => setAssignForm({ ...assignForm, subject_id: e.target.value })}
              >
                <option value="">All subjects</option>
                {subjects.filter((s) => s.class_id === assignForm.class_id).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={assignForm.is_class_teacher}
                onChange={(e) => setAssignForm({ ...assignForm, is_class_teacher: e.target.checked })}
              />
              Class teacher
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={saveAssignment}>Create assignment</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
