'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Send, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase } from '@/lib/supabase';
import { useMySchool } from '@/lib/hooks';
import type { AcademicYear, ClassRow, Examination, GradingScale, Subject } from '@/lib/types';
import { TERM_LABELS, TERMS } from '@/lib/grade-utils';
import { toast } from 'sonner';

export default function ExamsPage() {
  const { membership } = useMySchool();
  const [exams, setExams] = useState<Examination[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [scales, setScales] = useState<GradingScale[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterClass, setFilterClass] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [scaleOpen, setScaleOpen] = useState(false);
  const [form, setForm] = useState({
    class_id: '', subject_id: '', term: 'fa1', max_marks: '20', weightage: '10',
    exam_date: '', is_published: false,
  });
  const [scaleForm, setScaleForm] = useState({ grade: '', min_percent: '', max_percent: '', description: '' });

  const load = useCallback(async () => {
    if (!membership) return;
    setLoading(true);
    const [{ data: ex }, { data: cl }, { data: su }, { data: yr }, { data: sc }] = await Promise.all([
      supabase.from('examinations').select('*').order('exam_date'),
      supabase.from('classes').select('*').order('grade_level'),
      supabase.from('subjects').select('*').order('name'),
      supabase.from('academic_years').select('*').order('name', { ascending: false }),
      supabase.from('grading_scales').select('*').order('min_percent', { ascending: false }),
    ]);
    setExams((ex ?? []) as Examination[]);
    setClasses((cl ?? []) as ClassRow[]);
    setSubjects((su ?? []) as Subject[]);
    setYears((yr ?? []) as AcademicYear[]);
    setScales((sc ?? []) as GradingScale[]);
    setLoading(false);
  }, [membership]);

  useEffect(() => { load(); }, [load]);

  const activeYear = useMemo(() => years.find((y) => y.is_active) ?? years[0], [years]);
  const classById = new Map(classes.map((c) => [c.id, c.name]));
  const subjectById = new Map(subjects.map((s) => [s.id, s.name]));

  const filtered = exams.filter((e) => !filterClass || e.class_id === filterClass);

  const save = async () => {
    if (!membership || !activeYear) return;
    const payload = {
      school_id: membership.school_id,
      academic_year_id: activeYear.id,
      class_id: form.class_id,
      subject_id: form.subject_id,
      term: form.term,
      name: `${TERM_LABELS[form.term as keyof typeof TERM_LABELS]} - ${subjectById.get(form.subject_id) ?? ''}`,
      exam_type: form.term.startsWith('sa') ? 'summative' : 'formative',
      max_marks: Number(form.max_marks),
      weightage: Number(form.weightage),
      exam_date: form.exam_date || null,
      is_published: form.is_published,
    };
    const { error } = await supabase.from('examinations').insert(payload);
    if (error) {
      toast.error(error.code === '23505' ? 'This exam already exists for the class, subject and term.' : error.message);
      return;
    }
    toast.success('Examination created');
    setDialogOpen(false);
    load();
  };

  const togglePublish = async (e: Examination) => {
    const { error } = await supabase.from('examinations').update({ is_published: !e.is_published }).eq('id', e.id);
    if (error) { toast.error(error.message); return; }
    toast.success(e.is_published ? 'Results hidden' : 'Results published');
    load();
  };

  const remove = async (e: Examination) => {
    if (!confirm(`Delete ${e.name}? Marks for this exam will be removed too.`)) return;
    const { error } = await supabase.from('examinations').delete().eq('id', e.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Deleted');
    load();
  };

  const saveScale = async () => {
    if (!membership) return;
    const { error } = await supabase.from('grading_scales').insert({
      school_id: membership.school_id,
      grade: scaleForm.grade,
      min_percent: Number(scaleForm.min_percent),
      max_percent: Number(scaleForm.max_percent),
      description: scaleForm.description || null,
    });
    if (error) { toast.error(error.message); return; }
    toast.success('Grade band added');
    setScaleOpen(false);
    setScaleForm({ grade: '', min_percent: '', max_percent: '', description: '' });
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select className="rounded-md border px-3 py-2 text-sm bg-white" value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
          <option value="">All classes</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="flex-1" />
        <Button variant="outline" onClick={() => setScaleOpen(true)}>Grading rules</Button>
        <Button onClick={() => { setForm({ class_id: classes[0]?.id ?? '', subject_id: '', term: 'fa1', max_marks: '20', weightage: '10', exam_date: '', is_published: false }); setDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-1.5" /> Schedule exam
        </Button>
      </div>

      <div className="rounded-lg border bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Exam</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Max marks</TableHead>
              <TableHead>Weightage</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-slate-500">Loading…</TableCell></TableRow>
            ) : filtered.length ? filtered.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="font-medium">{TERM_LABELS[e.term]} · {subjectById.get(e.subject_id) ?? '—'}</TableCell>
                <TableCell>{classById.get(e.class_id) ?? '—'}</TableCell>
                <TableCell className="capitalize">{e.exam_type}</TableCell>
                <TableCell>{e.max_marks}</TableCell>
                <TableCell>{e.weightage}%</TableCell>
                <TableCell>{e.exam_date ?? '—'}</TableCell>
                <TableCell>
                  <Badge className={e.is_published ? 'bg-green-100 text-green-800 hover:bg-green-100' : 'bg-amber-100 text-amber-800 hover:bg-amber-100'}>
                    {e.is_published ? 'Published' : 'Draft'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={() => togglePublish(e)} title={e.is_published ? 'Unpublish' : 'Publish'}>
                      {e.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </Button>
                    <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(e)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={8} className="text-center py-10 text-slate-500">No exams scheduled yet.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Grading rules (school-wide)</CardTitle></CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {scales.map((s) => (
              <span key={s.id} className="rounded-md border bg-slate-50 px-3 py-1.5 text-sm">
                <b>{s.grade}</b> · {s.min_percent}–{s.max_percent}% {s.description ? `· ${s.description}` : ''}
              </span>
            ))}
            {!scales.length && <span className="text-sm text-slate-500">No grade bands configured yet.</span>}
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule examination</DialogTitle>
            <DialogDescription>One exam per class + subject + term, per academic year.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Class</Label>
              <select className="w-full rounded-md border px-3 py-2 text-sm bg-white" value={form.class_id}
                onChange={(e) => setForm({ ...form, class_id: e.target.value, subject_id: '' })}>
                <option value="">Select class…</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Subject</Label>
              <select className="w-full rounded-md border px-3 py-2 text-sm bg-white" value={form.subject_id}
                onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
                <option value="">Select subject…</option>
                {subjects.filter((s) => s.class_id === form.class_id).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Term</Label>
              <select className="w-full rounded-md border px-3 py-2 text-sm bg-white" value={form.term}
                onChange={(e) => setForm({ ...form, term: e.target.value })}>
                {TERMS.map((t) => <option key={t} value={t}>{TERM_LABELS[t]}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Max marks</Label>
              <Input type="number" min={1} value={form.max_marks} onChange={(e) => setForm({ ...form, max_marks: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Weightage (%)</Label>
              <Input type="number" min={0} max={100} value={form.weightage} onChange={(e) => setForm({ ...form, weightage: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Exam date</Label>
              <Input type="date" value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
              Publish results immediately after marks entry
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={!form.class_id || !form.subject_id}>Create</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={scaleOpen} onOpenChange={setScaleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add grade band</DialogTitle>
            <DialogDescription>Percent range mapped to a grade, used across report cards.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Grade</Label>
              <Input value={scaleForm.grade} onChange={(e) => setScaleForm({ ...scaleForm, grade: e.target.value })} placeholder="A+" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={scaleForm.description} onChange={(e) => setScaleForm({ ...scaleForm, description: e.target.value })} placeholder="Outstanding" />
            </div>
            <div className="space-y-1.5">
              <Label>Min %</Label>
              <Input type="number" value={scaleForm.min_percent} onChange={(e) => setScaleForm({ ...scaleForm, min_percent: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Max %</Label>
              <Input type="number" value={scaleForm.max_percent} onChange={(e) => setScaleForm({ ...scaleForm, max_percent: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setScaleOpen(false)}>Cancel</Button>
            <Button onClick={saveScale} disabled={!scaleForm.grade || scaleForm.min_percent === '' || scaleForm.max_percent === ''}>Add band</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
