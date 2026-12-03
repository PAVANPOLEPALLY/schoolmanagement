'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { supabase } from '@/lib/supabase';
import { useMySchool } from '@/lib/hooks';
import type { AcademicYear, ClassRow, Section, Subject } from '@/lib/types';
import { toast } from 'sonner';

export default function ClassesPage() {
  const { membership } = useMySchool();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [dialog, setDialog] = useState<null | 'class' | 'section' | 'subject'>(null);
  const [form, setForm] = useState({ class_id: '', name: '', grade_level: '1', code: '' });

  const load = useCallback(async () => {
    if (!membership) return;
    const [{ data: cl }, { data: sec }, { data: su }, { data: yr }] = await Promise.all([
      supabase.from('classes').select('*').order('grade_level'),
      supabase.from('sections').select('*').order('name'),
      supabase.from('subjects').select('*').order('name'),
      supabase.from('academic_years').select('*').order('name', { ascending: false }),
    ]);
    setClasses((cl ?? []) as ClassRow[]);
    setSections((sec ?? []) as Section[]);
    setSubjects((su ?? []) as Subject[]);
    setYears((yr ?? []) as AcademicYear[]);
  }, [membership]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!membership) return;
    if (dialog === 'class') {
      const { error } = await supabase.from('classes').insert({
        school_id: membership.school_id,
        name: form.name || `Class ${form.grade_level}`,
        grade_level: Number(form.grade_level),
      });
      if (error) { toast.error(error.message); return; }
      toast.success('Class added');
    } else if (dialog === 'section') {
      const { error } = await supabase.from('sections').insert({
        school_id: membership.school_id,
        class_id: form.class_id,
        name: form.name,
      });
      if (error) { toast.error(error.message); return; }
      toast.success('Section added');
    } else if (dialog === 'subject') {
      const { error } = await supabase.from('subjects').insert({
        school_id: membership.school_id,
        class_id: form.class_id,
        name: form.name,
        code: form.code || null,
      });
      if (error) { toast.error(error.message); return; }
      toast.success('Subject added');
    }
    setDialog(null);
    load();
  };

  const deleteRow = async (table: 'classes' | 'sections' | 'subjects', id: string, label: string) => {
    if (!confirm(`Delete ${label}?`)) return;
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    toast.success('Deleted');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => { setForm({ class_id: '', name: '', grade_level: '1', code: '' }); setDialog('class'); }}>
          <Plus className="h-4 w-4 mr-1.5" /> Add class
        </Button>
        <Button variant="outline" onClick={() => { setForm({ class_id: classes[0]?.id ?? '', name: '', grade_level: '', code: '' }); setDialog('section'); }}>
          <Plus className="h-4 w-4 mr-1.5" /> Add section
        </Button>
        <Button onClick={() => { setForm({ class_id: classes[0]?.id ?? '', name: '', grade_level: '', code: '' }); setDialog('subject'); }}>
          <Plus className="h-4 w-4 mr-1.5" /> Add subject
        </Button>
      </div>

      {years.length > 0 && (
        <div className="text-sm text-slate-600">
          Academic years:{' '}
          {years.map((y) => (
            <span key={y.id} className={`mr-3 ${y.is_active ? 'font-semibold text-blue-700' : ''}`}>
              {y.name}{y.is_active ? ' (active)' : ''}
            </span>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {classes.map((c) => (
          <Card key={c.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">{c.name}</CardTitle>
              <Button size="sm" variant="ghost" className="text-red-600 h-7" onClick={() => deleteRow('classes', c.id, c.name)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <div className="text-xs font-medium text-slate-500 mb-1.5">SECTIONS</div>
                <div className="flex flex-wrap gap-1.5">
                  {sections.filter((s) => s.class_id === c.id).map((s) => (
                    <span key={s.id} className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium">
                      {s.name}
                      <button className="text-slate-400 hover:text-red-600" onClick={() => deleteRow('sections', s.id, `section ${s.name}`)}>×</button>
                    </span>
                  ))}
                  {!sections.filter((s) => s.class_id === c.id).length && <span className="text-xs text-slate-400">None yet</span>}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 mb-1.5">SUBJECTS</div>
                <div className="flex flex-wrap gap-1.5">
                  {subjects.filter((s) => s.class_id === c.id).map((s) => (
                    <span key={s.id} className="inline-flex items-center gap-1 rounded bg-blue-50 text-blue-700 px-2 py-0.5 text-xs font-medium">
                      {s.name}
                      <button className="text-blue-300 hover:text-red-600" onClick={() => deleteRow('subjects', s.id, s.name)}>×</button>
                    </span>
                  ))}
                  {!subjects.filter((s) => s.class_id === c.id).length && <span className="text-xs text-slate-400">None yet</span>}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {!classes.length && (
          <div className="col-span-full rounded-lg border bg-white p-10 text-center text-slate-500">
            No classes yet. Add your first class to get started.
          </div>
        )}
      </div>

      <Dialog open={!!dialog} onOpenChange={(v) => !v && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="capitalize">Add {dialog}</DialogTitle>
            <DialogDescription>Applies to your school only.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            {dialog === 'class' && (
              <div className="space-y-1.5">
                <Label>Grade level (1–10)</Label>
                <Input type="number" min={1} max={10} value={form.grade_level}
                  onChange={(e) => setForm({ ...form, grade_level: e.target.value })} />
              </div>
            )}
            {dialog !== 'class' && (
              <div className="space-y-1.5">
                <Label>Class</Label>
                <select className="w-full rounded-md border px-3 py-2 text-sm bg-white" value={form.class_id}
                  onChange={(e) => setForm({ ...form, class_id: e.target.value })}>
                  <option value="">Select class…</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>{dialog === 'class' ? 'Display name (optional)' : dialog === 'section' ? 'Section name' : 'Subject name'}</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={dialog === 'section' ? 'A' : dialog === 'subject' ? 'Mathematics' : ''} />
            </div>
            {dialog === 'subject' && (
              <div className="space-y-1.5">
                <Label>Code (optional)</Label>
                <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="MATH" />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={save} disabled={dialog !== 'class' && !form.class_id}>Add</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
