'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase } from '@/lib/supabase';
import { useMySchool } from '@/lib/hooks';
import type { AcademicYear, ClassRow, Section, Student } from '@/lib/types';
import { toast } from 'sonner';

const EMPTY = {
  admission_number: '',
  full_name: '',
  date_of_birth: '',
  gender: 'male',
  class_id: '',
  section_id: '',
  parent_name: '',
  parent_phone: '',
  parent_email: '',
  address: '',
};

export default function StudentsPage() {
  const { membership } = useMySchool();
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('all');
  const [filterSection, setFilterSection] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState({ ...EMPTY });
  const [busy, setBusy] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('');

  const load = useCallback(async () => {
    if (!membership) return;
    setLoading(true);
    const [{ data: st }, { data: cl }, { data: sec }, { data: yr }] = await Promise.all([
      supabase.from('students').select('*').order('admission_number'),
      supabase.from('classes').select('*').order('grade_level'),
      supabase.from('sections').select('*').order('name'),
      supabase.from('academic_years').select('*').order('name', { ascending: false }),
    ]);
    setStudents((st ?? []) as Student[]);
    setClasses((cl ?? []) as ClassRow[]);
    setSections((sec ?? []) as Section[]);
    setYears((yr ?? []) as AcademicYear[]);
    setLoading(false);
  }, [membership]);

  useEffect(() => {
    load();
  }, [load]);

  const classById = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const sectionById = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);

  const filtered = students.filter((s) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q || s.full_name.toLowerCase().includes(q) || s.admission_number.toLowerCase().includes(q);
    const matchesClass = filterClass === 'all' || s.class_id === filterClass;
    const matchesSection = filterSection === 'all' || s.section_id === filterSection;
    return matchesSearch && matchesClass && matchesSection;
  });

  const openAdd = () => {
    setEditing(null);
    const activeYear = years.find((y) => y.is_active);
    setForm({ ...EMPTY, academic_year_id: activeYear?.id ?? '' } as any);
    setDialogOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      admission_number: s.admission_number,
      full_name: s.full_name,
      date_of_birth: s.date_of_birth ?? '',
      gender: s.gender ?? 'male',
      class_id: s.class_id ?? '',
      section_id: s.section_id ?? '',
      parent_name: s.parent_name ?? '',
      parent_phone: s.parent_phone ?? '',
      parent_email: s.parent_email ?? '',
      address: s.address ?? '',
    } as any);
    setDialogOpen(true);
  };

  const save = async () => {
    if (!membership) return;
    setBusy(true);
    try {
      const payload: any = {
        ...form,
        gender: form.gender || null,
        date_of_birth: form.date_of_birth || null,
        class_id: form.class_id || null,
        section_id: form.section_id || null,
        school_id: membership.school_id,
        academic_year_id: years.find((y) => y.is_active)?.id ?? null,
      };
      if (editing) {
        const { error } = await supabase.from('students').update(payload).eq('id', editing.id);
        if (error) { toast.error(error.message); return; }
        toast.success('Student updated');
      } else {
        const { error } = await supabase.from('students').insert(payload);
        if (error) { toast.error(error.message); return; }
        toast.success('Student added');
      }
      setDialogOpen(false);
      load();
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (s: Student) => {
    const { error } = await supabase.from('students').update({ is_active: !s.is_active }).eq('id', s.id);
    if (error) { toast.error(error.message); return; }
    toast.success(s.is_active ? 'Student deactivated' : 'Student reactivated');
    load();
  };

  const remove = async (s: Student) => {
    if (!confirm(`Delete ${s.full_name}? This also deletes their attendance and marks.`)) return;
    const { error } = await supabase.from('students').delete().eq('id', s.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Student deleted');
    load();
  };

  const importCsv = async () => {
    if (!membership) return;
    const lines = csvText.trim().split('\n').filter(Boolean);
    if (lines.length < 2) { toast.error('CSV needs a header row plus at least one row.'); return; }
    const header = lines[0].split(',').map((h) => h.trim());
    const rows = lines.slice(1).map((l) => {
      const cells = l.split(',').map((c) => c.trim());
      const obj: any = {};
      header.forEach((h, i) => { obj[h] = cells[i] ?? ''; });
      return obj;
    });
    const activeYear = years.find((y) => y.is_active);
    const payload = rows.map((r, i) => ({
      school_id: membership.school_id,
      admission_number: r.admission_number || `CSV-${Date.now()}-${i}`,
      full_name: r.full_name,
      gender: ['male', 'female', 'other'].includes((r.gender || '').toLowerCase()) ? r.gender.toLowerCase() : null,
      class_id: classes.find((c) => c.name.toLowerCase() === (r.class || '').toLowerCase())?.id ?? null,
      section_id: sections.find((s) => s.name.toLowerCase() === (r.section || '').toLowerCase())?.id ?? null,
      parent_name: r.parent_name || null,
      parent_phone: r.parent_phone || null,
      parent_email: r.parent_email || null,
      academic_year_id: activeYear?.id ?? null,
    })).filter((r) => r.full_name);

    if (!payload.length) { toast.error('No valid rows found (need full_name).'); return; }
    const { error } = await supabase.from('students').insert(payload);
    if (error) { toast.error(error.message); return; }
    toast.success(`Imported ${payload.length} students`);
    setCsvOpen(false);
    setCsvText('');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-52">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input placeholder="Search name or admission no." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
        </div>
        <Select value={filterClass} onValueChange={(v) => { setFilterClass(v); setFilterSection('all'); }}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Class" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All classes</SelectItem>
            {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterSection} onValueChange={setFilterSection}>
          <SelectTrigger className="w-32"><SelectValue placeholder="Section" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sections</SelectItem>
            {sections.filter((s) => filterClass === 'all' || s.class_id === filterClass).map((s) => (
              <SelectItem key={s.id} value={s.id}>Section {s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => setCsvOpen(true)}>
          <Upload className="h-4 w-4 mr-1.5" /> Import CSV
        </Button>
        <Button onClick={openAdd}><Plus className="h-4 w-4 mr-1.5" /> Add student</Button>
      </div>

      <div className="rounded-lg border bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Admission no.</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Section</TableHead>
              <TableHead>Parent</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-slate-500">Loading…</TableCell></TableRow>
            ) : filtered.length ? filtered.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-mono text-xs">{s.admission_number}</TableCell>
                <TableCell className="font-medium">{s.full_name}</TableCell>
                <TableCell>{s.class_id ? classById.get(s.class_id)?.name ?? '—' : '—'}</TableCell>
                <TableCell>{s.section_id ? sectionById.get(s.section_id)?.name ?? '—' : '—'}</TableCell>
                <TableCell className="text-sm">{s.parent_name ?? '—'}</TableCell>
                <TableCell>
                  <Badge className={s.is_active ? 'bg-green-100 text-green-800 hover:bg-green-100' : 'bg-slate-200 text-slate-700 hover:bg-slate-200'}>
                    {s.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(s)}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleActive(s)} title="Deactivate/reactivate">
                      <Switch checked={s.is_active} className="scale-75 pointer-events-none" />
                    </Button>
                    <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(s)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={7} className="text-center py-10 text-slate-500">No students found. Add your first student.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit student' : 'Add student'}</DialogTitle>
            <DialogDescription>Student details and guardian contact.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Admission number</Label>
              <Input value={form.admission_number} onChange={(e) => setForm({ ...form, admission_number: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Full name</Label>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Date of birth</Label>
              <Input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Gender</Label>
              <Select value={form.gender} onValueChange={(v) => setForm({ ...form, gender: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Class</Label>
              <Select value={form.class_id} onValueChange={(v) => setForm({ ...form, class_id: v, section_id: '' })}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Section</Label>
              <Select value={form.section_id} onValueChange={(v) => setForm({ ...form, section_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select section" /></SelectTrigger>
                <SelectContent>
                  {sections.filter((s) => s.class_id === form.class_id).map((s) => (
                    <SelectItem key={s.id} value={s.id}>Section {s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Parent name</Label>
              <Input value={form.parent_name} onChange={(e) => setForm({ ...form, parent_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Parent phone</Label>
              <Input value={form.parent_phone} onChange={(e) => setForm({ ...form, parent_phone: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Parent email</Label>
              <Input type="email" value={form.parent_email} onChange={(e) => setForm({ ...form, parent_email: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Address</Label>
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={busy || !form.full_name || !form.admission_number}>
              {editing ? 'Save changes' : 'Add student'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={csvOpen} onOpenChange={setCsvOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import students from CSV</DialogTitle>
            <DialogDescription>
              Header row: <code className="text-xs">admission_number,full_name,gender,class,section,parent_name,parent_phone,parent_email</code>. Class/section matched by name.
            </DialogDescription>
          </DialogHeader>
          <textarea
            className="w-full rounded-md border p-2 text-xs font-mono min-h-40"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'admission_number,full_name,gender,class,section,parent_name\nADM-101,New Student,male,Class 5,A,Parent Name'}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCsvOpen(false)}>Cancel</Button>
            <Button onClick={importCsv}>Import</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
