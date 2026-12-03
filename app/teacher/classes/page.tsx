'use client';

import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Users, GraduationCap } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase } from '@/lib/supabase';
import type { Student, TeacherAssignment } from '@/lib/types';

export default function TeacherClassesPage() {
  const [assignments, setAssignments] = useState<(TeacherAssignment & { classes?: any; subjects?: any })[]>([]);
  const [students, setStudents] = useState<Student[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: ta }, { data: st }] = await Promise.all([
        supabase.from('teacher_assignments').select('*, classes(name, grade_level), subjects(name, code)'),
        supabase.from('students').select('*').eq('is_active', true).order('full_name'),
      ]);
      setAssignments((ta ?? []) as any);
      setStudents((st ?? []) as Student[]);
    })();
  }, []);

  const classIds = new Set(assignments.map((a) => a.class_id));
  const myStudents = students.filter((s) => s.class_id && classIds.has(s.class_id));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Classes</CardTitle>
            <BookOpen className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent><div className="text-3xl font-bold">{classIds.size}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Students in my classes</CardTitle>
            <Users className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent><div className="text-3xl font-bold">{myStudents.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Subject assignments</CardTitle>
            <GraduationCap className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent><div className="text-3xl font-bold">{assignments.length}</div></CardContent>
        </Card>
      </div>

      <div className="rounded-lg border bg-white overflow-x-auto">
        <div className="px-4 py-3 border-b"><h2 className="font-semibold text-slate-900">My students</h2></div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Admission no.</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Parent</TableHead>
              <TableHead>Parent phone</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {myStudents.length ? myStudents.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-mono text-xs">{s.admission_number}</TableCell>
                <TableCell className="font-medium">{s.full_name}</TableCell>
                <TableCell>{assignments.find((a) => a.class_id === s.class_id)?.classes?.name ?? '—'}</TableCell>
                <TableCell>{s.parent_name ?? '—'}</TableCell>
                <TableCell>{s.parent_phone ?? '—'}</TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={5} className="text-center py-10 text-slate-500">No students in your assigned classes yet.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
