'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase } from '@/lib/supabase';
import { useMySchool } from '@/lib/hooks';
import type { ClassRow, Section, Student } from '@/lib/types';
import { toast } from 'sonner';

export default function AttendanceReportsPage() {
  const { membership } = useMySchool();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [rows, setRows] = useState<{ student: Student; present: number; total: number; pct: number }[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterClass, setFilterClass] = useState('');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  useEffect(() => {
    if (!membership) return;
    (async () => {
      const [{ data: cl }, { data: sec }] = await Promise.all([
        supabase.from('classes').select('*').order('grade_level'),
        supabase.from('sections').select('*').order('name'),
      ]);
      setClasses((cl ?? []) as ClassRow[]);
      setSections((sec ?? []) as Section[]);
    })();
  }, [membership]);

  const load = useCallback(async () => {
    if (!membership) return;
    setLoading(true);
    let q = supabase.from('attendance').select('student_id, status, students!inner(id, full_name, admission_number, class_id, section_id, is_active)');
    const { data } = await q;
    const counts = new Map<string, { present: number; total: number }>();
    for (const r of (data ?? []) as any[]) {
      const c = counts.get(r.student_id) ?? { present: 0, total: 0 };
      c.total += 1;
      if (r.status === 'present' || r.status === 'late') c.present += 1;
      counts.set(r.student_id, c);
    }
    const studentMap = new Map<string, Student>();
    for (const r of (data ?? []) as any[]) {
      if (r.students) studentMap.set(r.students.id, r.students as Student);
    }
    setRows(
      [...counts.entries()]
        .map(([sid, c]) => {
          const student = studentMap.get(sid);
          return student
            ? { student, present: c.present, total: c.total, pct: c.total ? (c.present / c.total) * 100 : 0 }
            : null;
        })
        .filter(Boolean) as any[]
    );
    setLoading(false);
  }, [membership]);

  useEffect(() => { load(); }, [load]);

  const filtered = rows
    .filter((r) => !filterClass || r.student.class_id === filterClass)
    .sort((a, b) => b.pct - a.pct);

  const classById = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);
  const sectionById = useMemo(() => new Map(sections.map((s) => [s.id, s.name])), [sections]);

  const classSummary = useMemo(() => {
    const m = new Map<string, { present: number; total: number }>();
    for (const r of filtered) {
      if (!r.student.class_id) continue;
      const c = m.get(r.student.class_id) ?? { present: 0, total: 0 };
      c.present += r.present;
      c.total += r.total;
      m.set(r.student.class_id, c);
    }
    return [...m.entries()].map(([cid, c]) => ({
      name: classById.get(cid) ?? '—',
      pct: c.total ? (c.present / c.total) * 100 : 0,
    }));
  }, [filtered, classById]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="rounded-md border px-3 py-2 text-sm bg-white" value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
          <option value="">All classes</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="flex-1" />
        <Button variant="outline" onClick={() => {
          const csv = [
            'admission_number,name,class,section,present_days,total_days,attendance_percent',
            ...filtered.map((r) => [r.student.admission_number, r.student.full_name, classById.get(r.student.class_id ?? '') ?? '', sectionById.get(r.student.section_id ?? '') ?? '', r.present, r.total, r.pct.toFixed(1)].join(',')),
          ].join('\n');
          const blob = new Blob([csv], { type: 'text/csv' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `attendance-report.csv`;
          a.click();
          URL.revokeObjectURL(url);
          toast.success('Report downloaded');
        }}>
          <Download className="h-4 w-4 mr-1.5" /> Export CSV
        </Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Class-wise attendance %</CardTitle></CardHeader>
        <CardContent>
          {classSummary.length ? (
            <div className="space-y-2.5">
              {classSummary.map((c) => (
                <div key={c.name} className="flex items-center gap-3">
                  <span className="w-20 text-sm text-slate-600">{c.name}</span>
                  <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${c.pct}%` }} />
                  </div>
                  <span className="w-14 text-right text-sm font-medium">{c.pct.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No attendance data yet.</p>
          )}
        </CardContent>
      </Card>

      <div className="rounded-lg border bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Admission no.</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Section</TableHead>
              <TableHead>Present / Total</TableHead>
              <TableHead>Attendance %</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-slate-500">Loading…</TableCell></TableRow>
            ) : filtered.length ? filtered.map((r) => (
              <TableRow key={r.student.id}>
                <TableCell className="font-mono text-xs">{r.student.admission_number}</TableCell>
                <TableCell className="font-medium">{r.student.full_name}</TableCell>
                <TableCell>{r.student.class_id ? classById.get(r.student.class_id) ?? '—' : '—'}</TableCell>
                <TableCell>{r.student.section_id ? sectionById.get(r.student.section_id) ?? '—' : '—'}</TableCell>
                <TableCell>{r.present} / {r.total}</TableCell>
                <TableCell>
                  <span className={r.pct >= 90 ? 'text-green-700 font-medium' : r.pct >= 75 ? 'text-amber-700 font-medium' : 'text-red-700 font-medium'}>
                    {r.pct.toFixed(1)}%
                  </span>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={6} className="text-center py-10 text-slate-500">No attendance recorded yet.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
