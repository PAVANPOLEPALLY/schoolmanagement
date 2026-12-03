'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CalendarCheck, ClipboardList } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase, getMembership } from '@/lib/supabase';
import type { ClassRow, Subject, TeacherAssignment, Teacher } from '@/lib/types';

export default function TeacherDashboard() {
  const [assignments, setAssignments] = useState<(TeacherAssignment & { classes?: ClassRow; subjects?: Subject })[]>([]);
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const membership = await getMembership();
    if (!membership) return;
    const { data: t } = await supabase
      .from('teachers').select('id').eq('user_id', membership.user_id).maybeSingle();
    if (!t) { setLoading(false); return; }
    setTeacherId(t.id);
    const { data: ta } = await supabase
      .from('teacher_assignments')
      .select('*, classes(name, grade_level), subjects(name, code)')
      .eq('teacher_id', t.id);
    setAssignments((ta ?? []) as any);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const subjectCount = new Set(assignments.filter((a) => a.subject_id).map((a) => a.subject_id)).size;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My teaching overview</h1>
        <p className="text-sm text-slate-500 mt-1">Your assigned classes and subjects for this academic year.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Assigned classes</CardTitle>
            <BookOpen className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{new Set(assignments.map((a) => a.class_id)).size}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Subjects taught</CardTitle>
            <BookOpen className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{subjectCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Class teacher of</CardTitle>
            <BookOpen className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{assignments.filter((a) => a.is_class_teacher).length}</div>
          </CardContent>
        </Card>
      </div>

      <div className="rounded-lg border bg-white">
        <div className="px-4 py-3 border-b flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">My assignments</h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading…</div>
        ) : assignments.length ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {assignments.map((a) => (
              <div key={a.id} className="rounded-lg border p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-medium">{(a as any).classes?.name ?? 'Class'}</div>
                    <div className="text-sm text-slate-500">
                      {a.subject_id ? (a as any).subjects?.name : 'All subjects'}
                    </div>
                  </div>
                  {a.is_class_teacher && <Badge>Class teacher</Badge>}
                </div>
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/teacher/attendance?class=${a.class_id}`}><CalendarCheck className="h-3.5 w-3.5 mr-1" />Attendance</Link>
                  </Button>
                  {a.subject_id && (
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/teacher/marks?class=${a.class_id}&subject=${a.subject_id}`}><ClipboardList className="h-3.5 w-3.5 mr-1" />Marks</Link>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-10 text-center text-sm text-slate-500">
            No class assignments yet. Your school admin will assign classes to you.
          </div>
        )}
      </div>
    </div>
  );
}
