'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CalendarCheck, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase, getMembership } from '@/lib/supabase';
import type { ClassRow, Section, Student } from '@/lib/types';
import { toast } from 'sonner';

const STATUSES = ['present', 'absent', 'late', 'half_day'] as const;
type Status = (typeof STATUSES)[number];

const STATUS_STYLES: Record<Status, string> = {
  present: 'bg-green-600 text-white',
  absent: 'bg-red-600 text-white',
  late: 'bg-amber-500 text-white',
  half_day: 'bg-slate-500 text-white',
};

export default function TeacherAttendancePage() {
  const params = useSearchParams();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classId, setClassId] = useState(params.get('class') ?? '');
  const [sectionId, setSectionId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [marks, setMarks] = useState<Record<string, Status>>({});
  const [existing, setExisting] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const myClassIds = useMemo(() => new Set(classes.map((c) => c.id)), [classes]);

  useEffect(() => {
    (async () => {
      const [{ data: cl }, { data: sec }] = await Promise.all([
        supabase.from('classes').select('*').order('grade_level'),
        supabase.from('sections').select('*').order('name'),
      ]);
      setClasses((cl ?? []) as ClassRow[]);
      setSections((sec ?? []) as Section[]);
      if (!classId && cl?.length) setClassId(cl[0].id);
    })();
  }, []);

  const loadStudents = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    let q = supabase.from('students').select('*').eq('class_id', classId).eq('is_active', true);
    if (sectionId) q = q.eq('section_id', sectionId);
    const { data: st } = await q.order('full_name');

    const { data: att } = await supabase
      .from('attendance')
      .select('student_id, status')
      .eq('attendance_date', date);

    const attMap = new Map((att ?? []).map((a) => [a.student_id, a.status]));
    const list = (st ?? []) as Student[];
    setStudents(list);
    setMarks(Object.fromEntries(list.map((s) => [s.id, (attMap.get(s.id) as Status) ?? 'present'])));
    setExisting(new Set(list.filter((s) => attMap.has(s.id)).map((s) => s.id)));
    setLoading(false);
  }, [classId, sectionId, date]);

  useEffect(() => { loadStudents(); }, [loadStudents]);

  const markAll = (status: Status) => {
    setMarks(Object.fromEntries(students.map((s) => [s.id, status])));
  };

  const save = async () => {
    setSaving(true);
    try {
      const rows = students.map((s) => ({
        student_id: s.id,
        class_id: s.class_id,
        section_id: s.section_id,
        attendance_date: date,
        status: marks[s.id],
        school_id: s.school_id,
      }));
      const { error } = await supabase
        .from('attendance')
        .upsert(rows, { onConflict: 'student_id,attendance_date' });
      if (error) { toast.error(error.message); return; }
      toast.success(existing.size ? 'Attendance updated' : 'Attendance saved');
      setExisting(new Set(students.map((s) => s.id)));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <label className="text-xs font-medium text-slate-500 block mb-1">Class</label>
          <select className="rounded-md border px-3 py-2 text-sm bg-white" value={classId}
            onChange={(e) => { setClassId(e.target.value); setSectionId(''); }}>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-slate-500 block mb-1">Section</label>
          <select className="rounded-md border px-3 py-2 text-sm bg-white" value={sectionId}
            onChange={(e) => setSectionId(e.target.value)}>
            <option value="">All sections</option>
            {sections.filter((s) => s.class_id === classId).map((s) => (
              <option key={s.id} value={s.id}>Section {s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-slate-500 block mb-1">Date</label>
          <input type="date" className="rounded-md border px-3 py-2 text-sm bg-white" value={date}
            onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="flex-1" />
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" className="h-9" onClick={() => markAll('present')}>All present</Button>
          <Button size="sm" variant="outline" className="h-9" onClick={() => markAll('absent')}>All absent</Button>
        </div>
        <Button onClick={save} disabled={saving || !students.length} className="h-9">
          <CheckCircle2 className="h-4 w-4 mr-1.5" />
          {saving ? 'Saving…' : existing.size ? 'Update attendance' : 'Save attendance'}
        </Button>
      </div>

      {existing.size > 0 && (
        <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          Attendance already exists for {existing.size} student(s) on this date — saving will update those records.
        </div>
      )}

      <div className="rounded-lg border bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Admission no.</TableHead>
              <TableHead>Student</TableHead>
              <TableHead className="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={3} className="text-center py-8 text-slate-500">Loading…</TableCell></TableRow>
            ) : students.length ? students.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-mono text-xs">{s.admission_number}</TableCell>
                <TableCell className="font-medium">{s.full_name}</TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex rounded-md overflow-hidden border">
                    {STATUSES.map((st) => (
                      <button
                        key={st}
                        className={`px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          marks[s.id] === st ? STATUS_STYLES[st] : 'bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                        onClick={() => setMarks((m) => ({ ...m, [s.id]: st }))}
                      >
                        {st === 'half_day' ? 'Half' : st[0].toUpperCase() + st.slice(1)}
                      </button>
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={3} className="text-center py-10 text-slate-500">
                  <CalendarCheck className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                  No active students in this class/section.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
